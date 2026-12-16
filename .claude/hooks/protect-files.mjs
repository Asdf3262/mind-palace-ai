#!/usr/bin/env node
// PreToolUse guard for file-writing tools (Edit, Write, NotebookEdit).
// - .env files: secrets, never written by Claude (.env.example is fine)
// - pnpm-lock.yaml: owned by pnpm; change it by running pnpm, not by editing
// - .git/: git internals
// - committed SQL migrations: immutable once committed; generate a new migration instead (ADR-0006)
// Pipe-test: echo '{"tool_name":"Edit","tool_input":{"file_path":".env"}}' | node .claude/hooks/protect-files.mjs

import { execFileSync } from 'node:child_process';
import path from 'node:path';

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `Blocked by .claude/hooks/protect-files.mjs: ${reason}`,
      },
    }),
  );
  process.exit(0);
}

function isTrackedByGit(file) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', file], {
      cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let file = '';
  try {
    const input = JSON.parse(raw)?.tool_input ?? {};
    file = input.file_path ?? input.notebook_path ?? '';
  } catch {
    process.exit(0);
  }
  if (!file) process.exit(0);

  const normalized = file.replace(/\\/g, '/');
  const base = path.posix.basename(normalized);

  if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') {
    deny('.env files hold secrets. Edit .env.example and ask the user to update their own .env.');
  }
  if (base === 'pnpm-lock.yaml') {
    deny('pnpm-lock.yaml is generated. Change dependencies with pnpm commands instead.');
  }
  if (/(^|\/)\.git\//.test(normalized)) {
    deny('Files inside .git/ are git internals.');
  }
  if (/(^|\/)drizzle\/.*\.sql$/.test(normalized) && isTrackedByGit(file)) {
    deny(
      'This migration is already committed, so it may have run somewhere. Generate a new migration instead of editing it (ADR-0006).',
    );
  }
  process.exit(0);
});
