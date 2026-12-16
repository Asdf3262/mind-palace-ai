#!/usr/bin/env node
// PreToolUse guard for Bash and PowerShell commands.
// Denies commands that are destructive, irreversible or that read secrets, and tells
// Claude why, so it can ask the user to run the command themselves if it is really intended.
// Pipe-test: echo '{"tool_name":"Bash","tool_input":{"command":"git push --force"}}' | node .claude/hooks/guard-bash.mjs

const RULES = [
  {
    test: /\bgit\s+push\b[^;&|]*\s(?:--force(?!-with-lease)|-f\b)/,
    reason: 'Force-pushing rewrites shared history.',
  },
  {
    test: /\bgit\s+reset\b[^;&|]*--hard\b/,
    reason: 'git reset --hard discards uncommitted work irreversibly.',
  },
  {
    test: /\bgit\s+clean\b[^;&|]*\s-\w*f/,
    reason: 'git clean -f deletes untracked files irreversibly.',
  },
  {
    test: /\bgit\b[^;&|]*\s--no-verify\b/,
    reason: 'Skipping git hooks bypasses the project checks.',
  },
  {
    test: /\brm\s+-\w*(?:rf|fr)\w*\s+(?:\/|~|\.{1,2}|\*)(?:\/)?(?:\s|$)/,
    reason: 'Recursive delete of a root, home, parent or wildcard path.',
  },
  {
    test: /\bRemove-Item\b[^;|]*-Recurse\b[^;|]*\s(?:[A-Za-z]:\\?|~|\.{1,2}|\*)(?:\s|$)/i,
    reason: 'Recursive delete of a drive root, home, parent or wildcard path.',
  },
  {
    test: /\bdrizzle-kit\s+(?:push|drop)\b/,
    reason:
      'drizzle-kit push/drop changes the database without a reviewed migration (ADR-0006). Use `drizzle-kit generate` + migrate; the user can run push themselves against a throwaway local DB.',
  },
  {
    test: /\bdocker(?:-compose|\s+compose)\b[^;&|]*\bdown\b[^;&|]*\s(?:-v|--volumes)\b/,
    reason: 'Removing Compose volumes deletes the local database.',
  },
  {
    test: /\bdocker\s+(?:volume\s+(?:rm|prune)|system\s+prune)\b/,
    reason: 'Pruning Docker volumes/system can delete the local database.',
  },
  {
    // destructive SQL, only when sent to a database client
    test: /\b(?:psql|docker\b[^;&|]*\bexec)\b[^;&|]*\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE)\b/i,
    reason: 'Destructive SQL against a database.',
  },
  {
    // reading env files (but not .env.example)
    test: /\b(?:cat|less|more|head|tail|bat|type|Get-Content|gc|grep|rg|findstr|source|nl|xxd|od|strings|awk|sed)\b[^;&|]*(?:^|[\s'"\/\\=])\.env(?:\.(?!example\b)[\w.-]+)?(?=$|[\s'";|&)<>])/i,
    reason: 'Reading .env files exposes secrets. Use .env.example for structure.',
  },
];

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let command = '';
  try {
    command = JSON.parse(raw)?.tool_input?.command ?? '';
  } catch {
    process.exit(0); // not our input shape: don't interfere
  }

  const hit = RULES.find((r) => r.test.test(command));
  if (!hit) process.exit(0);

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `Blocked by .claude/hooks/guard-bash.mjs: ${hit.reason} If this is really intended, ask the user to run it themselves.`,
      },
    }),
  );
});
