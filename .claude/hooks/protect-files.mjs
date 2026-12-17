#!/usr/bin/env node
// PreToolUse guard for file-writing tools (Edit, Write, NotebookEdit).
// - .env files: secrets, never written by Claude (.env.example is fine)
// - pnpm-lock.yaml: owned by pnpm; change it by running pnpm, not by editing
// - .git/: git internals
// - tracked Drizzle migrations (SQL and snapshots): immutable once tracked by git
//   (staged or committed); generate a new migration instead (ADR-0006). A migration
//   generated but not yet added to git can still be edited.
// Names are compared case-insensitively, as on Windows `.ENV` is the same file as `.env`,
// and `Apps/Api/drizzle/0000_x.sql` is the same file as the tracked `apps/api/...` one.
// Pipe-test: echo '{"tool_name":"Edit","tool_input":{"file_path":".env"}}' | node .claude/hooks/protect-files.mjs

import { execFileSync } from 'node:child_process';
import { deny as denyAs, isEnvFile, pass, readHookInput, guarded } from './lib/hook-io.mjs';

const deny = (reason) => denyAs('protect-files.mjs', reason);

function isTrackedByGit(file) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', file], {
      cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
      env: { ...process.env, GIT_ICASE_PATHSPECS: '1' }, // match regardless of letter case
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

await guarded('protect-files.mjs', async () => {
  const input = (await readHookInput())?.tool_input ?? {};
  const file = input.file_path ?? input.notebook_path ?? '';
  if (!file) pass();

  const normalized = file.replace(/\\/g, '/').toLowerCase();
  const base = normalized.split('/').pop();

  if (isEnvFile(normalized)) {
    deny('.env files hold secrets. Edit .env.example and ask the user to update their own .env.');
  }
  if (base === 'pnpm-lock.yaml') {
    deny('pnpm-lock.yaml is generated. Change dependencies with pnpm commands instead.');
  }
  if (/(^|\/)\.git\//.test(normalized)) {
    deny('Files inside .git/ are git internals.');
  }
  // drizzle-kit 1.x: drizzle/<timestamp>_<name>/{migration.sql,snapshot.json}; 0.x: drizzle/*.sql + drizzle/meta/*.json
  if (
    /(^|\/)drizzle\/(.*\.sql|.*\/snapshot\.json|meta\/.*\.json)$/.test(normalized) &&
    isTrackedByGit(file)
  ) {
    deny(
      'This migration is already tracked by git, so it may have run somewhere. Generate a new migration instead of editing it (ADR-0006).',
    );
  }
  pass();
});
