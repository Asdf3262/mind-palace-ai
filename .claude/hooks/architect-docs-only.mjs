#!/usr/bin/env node
// PreToolUse hook scoped to the `architect` subagent (see its frontmatter).
// The architect designs and doesn't implement: it may create or edit files only under docs/.
// Pipe-test: echo '{"tool_name":"Write","tool_input":{"file_path":"apps/api/x.ts"}}' | node .claude/hooks/architect-docs-only.mjs

import path from 'node:path';
import { deny, pass, readHookInput, guarded } from './lib/hook-io.mjs';

await guarded('architect-docs-only.mjs', async () => {
  const input = (await readHookInput())?.tool_input ?? {};
  const file = input.file_path ?? input.notebook_path ?? '';
  if (!file) pass();

  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const docs = path.resolve(root, 'docs');
  const target = path.resolve(root, file);
  // Windows paths are case-insensitive
  const rel = path.relative(docs.toLowerCase(), target.toLowerCase());
  const insideDocs = rel !== '' && rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel);

  if (!insideDocs) {
    deny(
      'architect-docs-only.mjs',
      `The architect agent writes only under docs/, and ${file} is outside it. Describe the change for the main session to make instead.`,
    );
  }
  pass();
});
