#!/usr/bin/env node
// PreToolUse guard for Bash and PowerShell commands.
// - deny: destructive or irreversible commands, and anything that names a .env file
//   (except the few commands known not to read it), with a reason Claude can act on
// - ask: outward-facing commands (git push, gh writes), so they always prompt, even
//   through the PowerShell tool or with git's global options, which permission rules miss
//
// Rules look at parsed commands (command word + arguments), not the raw text, so a
// commit message or grep pattern that mentions a dangerous command is not blocked.
//
// This is a best-effort extra layer, not a sandbox. A program that opens .env itself
// (`node -e "readFileSync('.env')"`) gets past any pattern matching. Permission prompts
// for commands that aren't allow-listed are the backstop.
//
// Pipe-test: echo '{"tool_name":"Bash","tool_input":{"command":"git push --force"}}' | node .claude/hooks/guard-bash.mjs

import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  ask,
  deny,
  guarded,
  isEnvFile,
  parseCommands,
  pass,
  readHookInput,
} from './lib/hook-io.mjs';

const HOOK = 'guard-bash.mjs';

/** Split --opt=value, -Opt:value into [--opt, value]. Leaves C:\path alone. */
const expand = (args) =>
  args.flatMap((a) => (/^-{1,2}[\w-]+[=:]./.test(a) ? a.split(/[=:](.*)/s).slice(0, 2) : [a]));
const shortCluster = (a, letter) =>
  new RegExp(`^-[a-z]*${letter}[a-z]*$`, 'i').test(a) && a.length <= 5;

// --- git ------------------------------------------------------------------------------

/** git's subcommand, after global options like -C dir, -c key=value, --git-dir=x. */
function gitSub(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    i += ['-C', '-c', '--git-dir', '--work-tree', '--namespace'].includes(args[i]) ? 2 : 1;
  }
  return { sub: args[i], rest: args.slice(i + 1) };
}

function gitRule({ cmd, args }) {
  if (cmd !== 'git') return null;
  const { sub, rest } = gitSub(args);
  if (
    rest.includes('--no-verify') ||
    (sub === 'commit' && rest.some((a) => shortCluster(a, 'n')))
  ) {
    return ['deny', 'Skipping git hooks bypasses the project checks.'];
  }
  if (sub === 'push') {
    const force = rest.some((a) => a === '--force' || shortCluster(a, 'f') || /^\+./.test(a));
    if (force)
      return ['deny', 'Force-pushing rewrites shared history. --force-with-lease is allowed.'];
    return [
      'ask',
      "Pushing publishes commits. CLAUDE.md: never push without the owner's go-ahead.",
    ];
  }
  if (sub === 'reset' && rest.includes('--hard')) {
    return ['deny', 'git reset --hard discards uncommitted work irreversibly.'];
  }
  if (sub === 'clean' && rest.some((a) => a === '--force' || shortCluster(a, 'f'))) {
    return ['deny', 'git clean -f deletes untracked files irreversibly.'];
  }
  if (sub === 'grep' && rest.some((a) => a === '--no-index' || a === '--no-exclude-standard')) {
    return [
      'deny',
      'git grep --no-index searches ignored files, including .env. Use the Grep tool.',
    ];
  }
  return null;
}

// --- gh -------------------------------------------------------------------------------

const GH_READ = new Set(['view', 'list', 'status', 'diff', 'checks', 'search', 'browse']);

function ghRule({ cmd, args }) {
  if (cmd !== 'gh') return null;
  const [group, action] = args;
  if (group === 'auth' && action === 'token') return ['deny', 'gh auth token prints a credential.'];
  if (!group || group.startsWith('-') || group === 'help' || args.includes('--help')) return null;
  if (group === 'api') {
    const method = expand(args).find((a, i, all) => ['-X', '--method'].includes(all[i - 1]));
    const writes =
      (method && method.toUpperCase() !== 'GET') ||
      args.some((a) => /^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a));
    return writes ? ['ask', 'gh api with a write method changes GitHub.'] : null;
  }
  if (group === 'auth' && action === 'status') return null;
  if (GH_READ.has(action)) return null;
  return [
    'ask',
    `gh ${group} ${action ?? ''} may change something on GitHub.`.replace(/\s+\./, '.'),
  ];
}

// --- recursive deletes of roots, drives, home, parent or wildcard -----------------------

const DELETE_COMMANDS = new Set(['rm', 'remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir']);
const DANGEROUS_TARGETS = [
  /^\/\*?$/, // /  /*
  /^\/[a-z]\/?\*?$/i, // Git Bash drive root: /c  /c/
  /^[a-z]:[\\/]?\*?$/i, // C:  C:\  C:/  C:\*
  /^~[\\/]?\*?$/, // ~  ~/  ~/*
  /^(?:\.{1,2}[\\/]?)+\*?$/, // .  ./  ..  ../..  ./*
  /^\*$/,
  /^\$\{?(?:home|env:userprofile|env:homepath)\}?[\\/]?\*?$/i,
];

function deleteRule({ cmd, args }) {
  if (!DELETE_COMMANDS.has(cmd)) return null;
  // -r -R -rf -fr (short clusters), -Recurse and any prefix from -rec, --recursive
  const recursive = args.some(
    (a) =>
      shortCluster(a, 'r') || /^-rec/i.test(a) || a === '--recursive' || a === '--no-preserve-root',
  );
  const targets = expand(args)
    .filter((a) => !a.startsWith('-'))
    .flatMap((a) => a.split(','));
  return recursive && targets.some((t) => DANGEROUS_TARGETS.some((re) => re.test(t)))
    ? ['deny', 'Recursive delete of a root, drive, home, parent or wildcard path.']
    : null;
}

// --- databases and Docker ---------------------------------------------------------------

function dataRule({ cmd, args, text }) {
  const words = [cmd, ...args].map((w) => w.toLowerCase());
  const dk = words.findIndex((w) => w === 'drizzle-kit' || w.endsWith('/drizzle-kit'));
  if (dk >= 0 && ['push', 'drop'].includes(words[dk + 1])) {
    return [
      'deny',
      'drizzle-kit push/drop changes the database without a reviewed migration (ADR-0006). Use generate + migrate; the user can run push themselves against a throwaway local DB.',
    ];
  }
  if (cmd === 'docker' || cmd === 'docker-compose') {
    if (words.includes('down') && (words.includes('-v') || words.includes('--volumes'))) {
      return ['deny', 'Removing Compose volumes deletes the local database.'];
    }
    if (
      (words.includes('volume') && (words.includes('rm') || words.includes('prune'))) ||
      (words.includes('system') && words.includes('prune'))
    ) {
      return ['deny', 'Pruning Docker volumes/system can delete the local database.'];
    }
    const safeConfig = [
      '--no-interpolate',
      '--services',
      '--volumes',
      '--profiles',
      '--images',
      '-q',
      '--quiet',
    ];
    if (
      words.includes('config') &&
      words.includes(cmd === 'docker' ? 'compose' : 'config') &&
      !words.some((w) => safeConfig.includes(w))
    ) {
      return [
        'deny',
        'docker compose config prints values interpolated from .env. Add --no-interpolate.',
      ];
    }
  }
  if (
    (cmd === 'psql' || (cmd === 'docker' && words.includes('exec'))) &&
    /\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE)\b/i.test(text)
  ) {
    return ['deny', 'Destructive SQL against a database.'];
  }
  return null;
}

// --- .env files -------------------------------------------------------------------------
// Inverted on purpose: any command that names a .env file is denied, except the few
// that are known not to print it. A list of "reader" commands always misses one.

const LISTERS = new Set(['ls', 'dir', 'get-childitem', 'gci', 'test-path', 'stat']);
const COPIERS = new Set(['cp', 'copy', 'copy-item', 'cpi']);

function envRule({ cmd, args }) {
  if (LISTERS.has(cmd)) return null;
  if (cmd === 'git' && ['check-ignore', 'status'].includes(gitSub(args).sub)) return null;
  const words = expand(args);
  const exempt = new Set();
  words.forEach((w, i) => {
    const prev = (words[i - 1] ?? '').toLowerCase();
    // --env-file hands the file to a program without printing it; --exclude keeps it out
    if (
      ['--env-file', '--exclude', '--exclude-dir', '-exclude', '--glob', '-g', '--iglob'].includes(
        prev,
      )
    )
      exempt.add(i);
  });
  if (COPIERS.has(cmd)) {
    // copying *to* .env (cp .env.example .env) reads nothing secret
    const destFlag = words.findIndex((w) =>
      ['-destination', '-dest', '-t', '--target-directory'].includes(w.toLowerCase()),
    );
    if (destFlag >= 0) exempt.add(destFlag + 1);
    else {
      const positional = words.map((w, i) => [w, i]).filter(([w]) => !w.startsWith('-'));
      if (positional.length >= 2) exempt.add(positional.at(-1)[1]);
    }
  }
  const named = words.some((w, i) => !exempt.has(i) && isEnvFile(w));
  return named
    ? [
        'deny',
        'This command names a .env file, which holds secrets. Use .env.example for structure.',
      ]
    : null;
}

const SKIP_DIRS = new Set(['node_modules', '.git', '.next', '.turbo', 'dist', 'coverage']);

/** Is there a .env file under dir? Shallow, bounded walk; unreadable or missing means no. */
function containsEnvFile(dir, depth = 5) {
  let entries;
  try {
    if (!statSync(dir).isDirectory()) return false;
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  return entries.some((e) =>
    e.isDirectory()
      ? depth > 0 && !SKIP_DIRS.has(e.name) && containsEnvFile(path.join(dir, e.name), depth - 1)
      : isEnvFile(e.name),
  );
}

function recursiveSearchRule({ cmd, args }) {
  const excludesEnv = args.some((a) => /\.env/i.test(a));
  if (excludesEnv) return null;
  if (
    ['grep', 'egrep', 'fgrep'].includes(cmd) &&
    args.some((a) => shortCluster(a, 'r') || a === '--recursive' || a === '--dereference-recursive')
  ) {
    // grep [flags] PATTERN [PATH...], or grep -e PATTERN [PATH...]; no path means "."
    const positional = expand(args).filter((a) => !a.startsWith('-'));
    const paths = positional.slice(1); // the first is the pattern (or the -e value)
    const reachesEnv = (paths.length ? paths : ['.']).some((p) =>
      containsEnvFile(path.resolve(CWD, p)),
    );
    return reachesEnv
      ? [
          'deny',
          "This recursive search reaches a .env file. Use the Grep tool (it honours .gitignore and the permission rules), or add --exclude='.env*'.",
        ]
      : null;
  }
  const findstrRecursive = cmd === 'findstr' && args.some((a) => /^\/s$/i.test(a));
  const rgUnrestricted =
    cmd === 'rg' &&
    (args.some((a) => /^-u{2,}$/.test(a) || a === '--unrestricted') ||
      (args.some((a) => a.startsWith('--no-ignore') || a === '-u') &&
        args.some((a) => a === '--hidden' || a === '-.')));
  return findstrRecursive || rgUnrestricted
    ? [
        'deny',
        "A recursive search would also read .env. Use the Grep tool (it honours .gitignore and the permission rules), or add --exclude='.env*'.",
      ]
    : null;
}

// --- main -----------------------------------------------------------------------------

// the directory the command runs in, for resolving relative paths
let CWD = process.env.CLAUDE_PROJECT_DIR || process.cwd();

const RULES = [gitRule, ghRule, deleteRule, dataRule, envRule, recursiveSearchRule];

await guarded(HOOK, async () => {
  const input = await readHookInput();
  const line = input?.tool_input?.command ?? '';
  if (input?.cwd) CWD = input.cwd;
  const results = parseCommands(line).flatMap((c) => RULES.map((rule) => rule(c)).filter(Boolean));
  const denied = results.find(([d]) => d === 'deny');
  if (denied)
    deny(HOOK, `${denied[1]} If this is really intended, ask the user to run it themselves.`);
  const asked = results.find(([d]) => d === 'ask');
  if (asked) ask(HOOK, asked[1]);
  pass();
});
