// Shared I/O and command parsing for the PreToolUse hooks in .claude/hooks/.
// A hook reads one JSON object on stdin. To block the tool call it prints a
// `permissionDecision: "deny"` object (or "ask", to force a prompt) and exits 0.
// Exiting 0 with no output lets the call continue to the normal permission checks.
// Exiting 2 is a blocking error: hooks use it when they crash (see guarded()).

/** Read the hook's stdin JSON. Resolves to {} if it is missing or not JSON. */
export function readHookInput() {
  return new Promise((resolve) => {
    let raw = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => (raw += chunk));
    process.stdin.on('end', () => {
      try {
        resolve(JSON.parse(raw) ?? {});
      } catch {
        // Not the input shape a hook expects (no tool call to judge): let it through.
        resolve({});
      }
    });
  });
}

function decide(decision, hookFile, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: `${decision === 'deny' ? 'Blocked' : 'Flagged'} by .claude/hooks/${hookFile}: ${reason}`,
      },
    }),
  );
  process.exit(0);
}

/** Block the tool call with a reason Claude can act on, then exit. */
export const deny = (hookFile, reason) => decide('deny', hookFile, reason);

/** Force a permission prompt, even if an allow rule matches, then exit. */
export const ask = (hookFile, reason) => decide('ask', hookFile, reason);

/** Let the tool call continue to the normal permission checks. */
export function pass() {
  process.exit(0);
}

/**
 * Run a hook body so that a bug in it blocks the call (exit 2) instead of letting it
 * through. Second layer behind `onFailure: "block"` in settings.json.
 */
export async function guarded(hookFile, body) {
  try {
    await body();
  } catch (err) {
    process.stderr.write(
      `.claude/hooks/${hookFile} crashed, so the call is blocked: ${err?.stack ?? err}\n`,
    );
    process.exit(2);
  }
}

// --- command parsing ------------------------------------------------------------------
// Good enough for guard rules, not a shell parser. Splits a command line into simple
// commands on ; & | newlines and parentheses outside quotes. $( and backticks also
// split inside double quotes, because the shell runs them there too.

const SEPARATORS = new Set([';', '&', '|', '\n', '\r', '(', ')', '`']);

function splitCommands(line) {
  const out = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote === "'") {
      cur += c;
      if (c === "'") quote = null;
      continue;
    }
    if ((c === '$' && line[i + 1] === '(') || c === '`') {
      out.push(cur);
      cur = '';
      if (c === '$') i++;
      continue;
    }
    if (quote === '"') {
      if (c === ')') {
        // most likely the end of a $( ... ) inside the quotes
        out.push(cur);
        cur = '';
        continue;
      }
      cur += c;
      if (c === '"' && line[i - 1] !== '\\') quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      cur += c;
      continue;
    }
    if (SEPARATORS.has(c)) {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Split a simple command into words, removing quotes. A quoted string stays one word. */
function splitWords(segment) {
  const out = [];
  let cur = '';
  let quote = null;
  let started = false;
  for (const c of segment) {
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      started = true;
    } else if (/\s/.test(c)) {
      if (started || cur) out.push(cur);
      cur = '';
      started = false;
    } else {
      cur += c;
    }
  }
  if (started || cur) out.push(cur);
  return out;
}

// Words that run the next word as the command.
const WRAPPERS = new Set([
  'sudo',
  'command',
  'builtin',
  'exec',
  'nohup',
  'time',
  'nice',
  'env',
  'xargs',
]);

/** Normalise a command name: /bin/rm, \rm, rm.exe and RM all become rm. */
export function commandName(word = '') {
  return word
    .replace(/^\\/, '')
    .split(/[\\/]/)
    .pop()
    .toLowerCase()
    .replace(/\.exe$/, '');
}

/**
 * Parse a command line into simple commands: { cmd, args, text }.
 * Leading VAR=value assignments and wrappers like sudo, env or xargs are skipped.
 */
export function parseCommands(line) {
  return splitCommands(line).map((text) => {
    const ws = splitWords(text);
    let i = 0;
    while (i < ws.length - 1) {
      if (/^\w+=/.test(ws[i])) {
        i++; // VAR=value
      } else if (WRAPPERS.has(commandName(ws[i]))) {
        i++;
        // the wrapper's own flags and numbers: env -i, xargs -0, nice -n 5
        while (i < ws.length - 1 && (ws[i].startsWith('-') || /^\d+$/.test(ws[i]))) i++;
      } else {
        break;
      }
    }
    return { cmd: commandName(ws[i]), args: ws.slice(i + 1), text };
  });
}

/** A .env file name other than .env.example, or a glob that can match one. Case-insensitive, as Windows is. */
export function isEnvFile(p) {
  const base = p.replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/^</, '');
  if (base === '.env.example') return false;
  return /^\.env(\.[\w.-]+)?$/.test(base) || /^\.env[\w.-]*[*?[]/.test(base);
}
