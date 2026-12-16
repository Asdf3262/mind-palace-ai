// Regression tests for the guard hooks. Run: node .claude/hooks/test-hooks.mjs
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bashHook = path.join(root, '.claude/hooks/guard-bash.mjs');
const fileHook = path.join(root, '.claude/hooks/protect-files.mjs');

const run = (hook, input) => {
  const r = spawnSync('node', [hook], { input: JSON.stringify(input), encoding: 'utf8', cwd: root, env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
  if (r.status !== 0) return `EXIT ${r.status} ${r.stderr}`;
  return r.stdout.includes('"deny"') ? 'deny' : 'allow';
};

const bashCases = [
  ['git push --force origin main', 'deny'],
  ['git push -f', 'deny'],
  ['git push --force-with-lease', 'allow'],
  ['git push origin main', 'allow'],
  ['git reset --hard HEAD~1', 'deny'],
  ['git reset --soft HEAD~1', 'allow'],
  ['git clean -fd', 'deny'],
  ['git commit --no-verify -m x', 'deny'],
  ['rm -rf /', 'deny'],
  ['rm -rf ~', 'deny'],
  ['rm -rf *', 'deny'],
  ['rm -rf node_modules', 'allow'],
  ['rm -rf ./dist', 'allow'],
  ['Remove-Item -Recurse -Force C:\\', 'deny'],
  ['Remove-Item -Recurse -Force .\\dist', 'allow'],
  ['pnpm drizzle-kit push', 'deny'],
  ['pnpm drizzle-kit generate', 'allow'],
  ['docker compose down -v', 'deny'],
  ['docker compose down', 'allow'],
  ['docker volume prune', 'deny'],
  ['docker compose exec postgres psql -c "DROP TABLE memories"', 'deny'],
  ['grep -r "DROP TABLE" docs', 'allow'],
  ['cat .env', 'deny'],
  ['cat apps/api/.env.local', 'deny'],
  ['Get-Content .env', 'deny'],
  ['cat .env.example', 'allow'],
  ['cp .env.example .env', 'allow'],
  ['ls -la', 'allow'],
];
const fileCases = [
  ['.env', 'deny'],
  ['apps/api/.env.local', 'deny'],
  ['D:\\x\\apps\\api\\.env', 'deny'],
  ['.env.example', 'allow'],
  ['pnpm-lock.yaml', 'deny'],
  ['.git/config', 'deny'],
  ['apps/api/drizzle/0001_new.sql', 'allow'], // untracked -> editable
  ['README.md', 'allow'],
];

let fail = 0;
for (const [command, want] of bashCases) {
  const got = run(bashHook, { tool_name: 'Bash', tool_input: { command } });
  if (got !== want) { fail++; console.log(`FAIL bash  ${want} <- ${got}: ${command}`); }
}
for (const [file_path, want] of fileCases) {
  const got = run(fileHook, { tool_name: 'Edit', tool_input: { file_path } });
  if (got !== want) { fail++; console.log(`FAIL file  ${want} <- ${got}: ${file_path}`); }
}
console.log(`${bashCases.length + fileCases.length - fail}/${bashCases.length + fileCases.length} passed`);
process.exit(fail ? 1 : 0);
