#!/usr/bin/env node
// PreToolUse hook scoped to the `code-reviewer` subagent (see its frontmatter).
// The reviewer never changes anything, so its shell is an allowlist: read-only git
// commands, the project's check scripts (without fix/update flags), and output filters
// after a pipe. Redirection, command substitution and anything else are denied.
// guard-bash.mjs still runs too, so .env reads are blocked here as everywhere.
// Pipe-test: echo '{"tool_name":"Bash","tool_input":{"command":"git checkout ."}}' | node .claude/hooks/reviewer-readonly-bash.mjs

import { deny, guarded, pass, readHookInput } from './lib/hook-io.mjs';

const HOOK = 'reviewer-readonly-bash.mjs';

const ALLOWED = [
  /^cd \S.*$/,
  /^ls(?: [^>]*)?$/,
  // read-only git; `git branch` only to show, never to create, delete or rename
  /^git (?:status|diff|log|show|blame|rev-parse|ls-files|grep|merge-base|shortlog)(?:\s|$)/,
  /^git branch(?: (?:--show-current|--list|-a|-r|-v|-vv|--contains \S+))*$/,
  // the project's checks: exact script names, so lint:fix and friends don't match
  /^pnpm (?:(?:-r|--recursive|--filter \S+|-F \S+) )*(?:run )?(?:typecheck|lint|test|check)(?:\s|$)/,
  /^node \.claude\/hooks\/test-hooks\.mjs$/,
];
// Flags that make an allowed command write: fixers, snapshot updates, output files, pagers.
const WRITING_FLAGS =
  /(?:^|\s)(?:--fix\S*|--write|-u|--update\S*|--output\S*|-o|-O\S*|--open-files-in-pager\S*|--ext-diff|--no-index)(?:\s|$)/;
// Output filters, only after a pipe, and without arguments that write (sort -o, tee).
const FILTERS = /^(?:head|tail|wc|grep|cut)(?:\s|$)/;

await guarded(HOOK, async () => {
  // merging stderr into stdout is harmless; strip it before looking for redirection and &
  const command = ((await readHookInput())?.tool_input?.command ?? '')
    .replace(/\s2>&1(?=\s|$)/g, '')
    .trim();
  const reject = (why) =>
    deny(
      HOOK,
      `The code-reviewer agent runs read-only commands only (${why}). Report what you would run instead.`,
    );

  if (/[`<>\n\r]|\$\(/.test(command)) reject('no redirection, substitution or multi-line commands');
  if (/(?<!&)&(?!&)/.test(command)) reject('no background or chained commands with a single &');

  // && || and ; chain whole commands; | feeds a filter
  for (const chained of command.split(/&&|\|\||;/)) {
    const [first, ...piped] = chained.split('|').map((s) => s.trim().replace(/\s+/g, ' '));
    if (!ALLOWED.some((re) => re.test(first))) reject(`not on the allowlist: ${first}`);
    if (!first.startsWith('cd ') && WRITING_FLAGS.test(first))
      reject(`a flag that writes or runs a program: ${first}`);
    for (const f of piped) if (!FILTERS.test(f)) reject(`not a read-only filter: ${f}`);
  }
  pass();
});
