// Regression tests for the guard hooks. Run: node .claude/hooks/test-hooks.mjs
// Every rule has cases that must be blocked and near-misses that must stay allowed.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const hook = (name) => path.join(root, '.claude/hooks', name);

// A throwaway repo: a committed migration, a dummy .env (no real secrets) in apps/api,
// and a docs folder without one.
const fixture = mkdtempSync(path.join(tmpdir(), 'mp-hooks-'));
mkdirSync(path.join(fixture, 'apps/api/drizzle/20260101000000_init'), { recursive: true });
mkdirSync(path.join(fixture, 'docs'));
writeFileSync(path.join(fixture, 'apps/api/drizzle/0000_init.sql'), 'select 1;\n');
writeFileSync(
  path.join(fixture, 'apps/api/drizzle/20260101000000_init/migration.sql'),
  'select 1;\n',
);
writeFileSync(path.join(fixture, 'apps/api/drizzle/20260101000000_init/snapshot.json'), '{}\n');
writeFileSync(path.join(fixture, 'apps/api/.env'), 'DUMMY=1\n');
writeFileSync(path.join(fixture, 'docs/notes.md'), 'notes\n');
const git = (...args) => execFileSync('git', args, { cwd: fixture, stdio: 'ignore' });
git('init', '-q');
git('add', 'apps/api/drizzle');
git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');

const run = (hookFile, input, projectDir = root) => {
  const r = spawnSync('node', [hookFile], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    cwd: projectDir,
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
  if (r.status !== 0) return `EXIT ${r.status} ${r.stderr}`;
  if (r.stdout.includes('"deny"')) return 'deny';
  if (r.stdout.includes('"ask"')) return 'ask';
  return 'allow';
};

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: fixture });
const edit = (file_path) => ({ tool_name: 'Edit', tool_input: { file_path } });

const suites = {
  'guard-bash.mjs': {
    input: bash,
    project: fixture,
    cases: [
      // force-push is blocked in every spelling; the lease forms only ask, like any push
      ['git push --force origin main', 'deny'],
      ['git push -f', 'deny'],
      ['git push -fu origin main', 'deny'],
      ['git push origin +main', 'deny'],
      ['git -C . push --force', 'deny'],
      ['git push --force-with-lease', 'ask'],
      ['git push --force-with-lease --force-if-includes', 'ask'],
      ['git push -u origin feature-fix', 'ask'],
      ['git -c core.x=y push origin main', 'ask'],
      ['git reset --hard HEAD~1', 'deny'],
      ['git reset --soft HEAD~1', 'allow'],
      ['git clean -fd', 'deny'],
      ['git clean --force', 'deny'],
      ['git clean -n', 'allow'],
      ['git commit --no-verify -m x', 'deny'],
      ['git commit -nm x', 'deny'],
      ['git commit -m "docs: never run drizzle-kit push; or git push --force"', 'allow'],
      ['git status', 'allow'],
      // gh: reads pass, writes ask, the token is never printed
      ['gh pr view 12', 'allow'],
      ['gh pr list', 'allow'],
      ['gh pr create --fill', 'ask'],
      ['gh repo create mind-palace-ai --private', 'ask'],
      ['gh gist create notes.md', 'ask'],
      ['gh api repos/o/r/pulls', 'allow'],
      ['gh api -X POST repos/o/r/issues', 'ask'],
      ['gh api repos/o/r/issues -f title=x', 'ask'],
      ['gh auth status', 'allow'],
      ['gh auth token', 'deny'],
      // recursive deletes of roots, home, parent or wildcard
      ['rm -rf /', 'deny'],
      ['rm -rf ~', 'deny'],
      ['rm -rf *', 'deny'],
      ['rm -r -f /', 'deny'],
      ['rm -rf --no-preserve-root /', 'deny'],
      ['rm -rf ./', 'deny'],
      ['rm -rf ../..', 'deny'],
      ['rm -rf /c/', 'deny'],
      ['rm -rf ${HOME}', 'deny'],
      ['sudo rm -rf /', 'deny'],
      ['/bin/rm -rf /', 'deny'],
      ['\\rm -rf ~', 'deny'],
      ['command rm -rf /', 'deny'],
      ['env rm -rf /', 'deny'],
      ['echo hi && rm -rf ..', 'deny'],
      ['rm -rf node_modules', 'allow'],
      ['rm -rf ./dist', 'allow'],
      ['rm -f .', 'allow'], // not recursive: fails harmlessly
      ['Remove-Item -Recurse -Force C:\\', 'deny'],
      ['Remove-Item C:\\ -Recurse -Force', 'deny'],
      ['Remove-Item -Path ~ -Recurse', 'deny'],
      ['ri -r *', 'deny'],
      ['Remove-Item -Force .\\x.txt', 'allow'],
      ['Remove-Item -Recurse -Force .\\dist', 'allow'],
      // databases and volumes
      ['pnpm drizzle-kit push', 'deny'],
      ['pnpm exec drizzle-kit drop', 'deny'],
      ['pnpm drizzle-kit generate', 'allow'],
      ['grep -n "drizzle-kit push" docs/notes.md', 'allow'],
      ['docker compose down -v', 'deny'],
      ['docker compose down', 'allow'],
      ['docker volume prune', 'deny'],
      ['docker compose exec postgres psql -c "DROP TABLE memories"', 'deny'],
      ['docker compose config', 'deny'],
      ['docker compose config --no-interpolate', 'allow'],
      ['docker compose config --services', 'allow'],
      ['docker compose --env-file .env up -d', 'allow'], // Compose reads it; Claude doesn't see it
      // .env: any command that names one, except listing, ignoring and copying onto it
      ['cat .env', 'deny'],
      ['cat apps/api/.env.local', 'deny'],
      ['cat .ENV', 'deny'],
      ['cat .env*', 'deny'],
      ['head .env?', 'deny'],
      ['Get-Content .env', 'deny'],
      ['Get-Content -Path:.env', 'deny'],
      ['Get-Content -Path .env.staging', 'deny'],
      ['Select-String -Path .env -Pattern KEY', 'deny'],
      ['git diff --no-index .env.example .env', 'deny'],
      ['diff .env .env.example', 'deny'],
      ['sort .env', 'deny'],
      ['cut -d= -f2 .env', 'deny'],
      ['jq . .env', 'deny'],
      ['cp .env backup.txt', 'deny'],
      ['Copy-Item .env C:\\temp\\x', 'deny'],
      ['Copy-Item -Destination x -Path .env', 'deny'],
      ['node script.js < .env', 'deny'],
      ['echo "$(cat .env)"', 'deny'],
      ['source .env', 'deny'],
      ['echo KEY=x > .env', 'deny'],
      ['cat .env.example', 'allow'],
      ['cp .env.example .env', 'allow'],
      ['Copy-Item .env.example -Destination .env', 'allow'],
      ['ls -la .env', 'allow'],
      ['git check-ignore .env', 'allow'],
      ['node --env-file=.env dist/main.js', 'allow'],
      // recursive search: blocked only where it would reach a .env file
      ['grep -rn DATABASE_URL .', 'deny'],
      ['grep -r DATABASE_URL', 'deny'],
      ['grep -rn DATABASE_URL apps', 'deny'],
      ['grep -rn DATABASE_URL . --exclude=.env*', 'allow'],
      ['grep -r "DROP TABLE" docs', 'allow'],
      ['git grep --no-index KEY', 'deny'],
      ['git grep KEY', 'allow'],
      ['rg -uu KEY', 'deny'],
      ['rg KEY', 'allow'],
      ['ls -la', 'allow'],
    ],
  },
  'protect-files.mjs': {
    input: edit,
    project: fixture,
    cases: [
      ['.env', 'deny'],
      ['.ENV', 'deny'],
      ['apps/api/.env.local', 'deny'],
      ['D:\\x\\apps\\api\\.env', 'deny'],
      ['.env.example', 'allow'],
      ['pnpm-lock.yaml', 'deny'],
      ['.git/config', 'deny'],
      ['apps/api/drizzle/0000_init.sql', 'deny'], // committed
      ['Apps/Api/Drizzle/0000_INIT.sql', 'deny'], // same file on Windows
      [path.join(fixture, 'apps', 'api', 'drizzle', '0000_init.sql'), 'deny'],
      ['apps/api/drizzle/0001_new.sql', 'allow'], // not yet in git: editable
      ['apps/api/drizzle/meta/0001_snapshot.json', 'allow'],
      ['apps/api/drizzle/20260101000000_init/migration.sql', 'deny'], // drizzle-kit 1.x layout
      ['apps/api/drizzle/20260101000000_init/snapshot.json', 'deny'],
      ['apps/api/drizzle/20260102000000_next/migration.sql', 'allow'],
      ['README.md', 'allow'],
    ],
  },
  'architect-docs-only.mjs': {
    input: edit,
    cases: [
      ['docs/specs/001-capture.md', 'allow'],
      [path.join(root, 'docs', 'adr', '0007-x.md'), 'allow'],
      ['DOCS/adr/0007-x.md', 'allow'], // Windows: same folder
      ['docs/..notes.md', 'allow'],
      ['apps/api/src/main.ts', 'deny'],
      ['CLAUDE.md', 'deny'],
      ['.claude/settings.json', 'deny'],
      ['docs/../apps/api/x.ts', 'deny'],
      ['docs-old/x.md', 'deny'],
      ['docs', 'deny'],
    ],
  },
  'reviewer-readonly-bash.mjs': {
    input: bash,
    cases: [
      ['git diff', 'allow'],
      ['git diff --staged', 'allow'],
      ['git diff -w', 'allow'],
      ['git log --oneline -10', 'allow'],
      ['git show HEAD --stat', 'allow'],
      ['git branch --show-current', 'allow'],
      ['git diff | head -50', 'allow'],
      ['cd "D:/Development/New folder" && git status --short', 'allow'],
      ['ls -la apps', 'allow'],
      ['pnpm typecheck', 'allow'],
      ['pnpm check', 'allow'],
      ['pnpm check:fix', 'deny'],
      ['pnpm --filter api test 2>&1', 'allow'],
      ['node .claude/hooks/test-hooks.mjs', 'allow'],
      ['git checkout .', 'deny'],
      ['git branch -D main', 'deny'],
      ['git commit -m x', 'deny'],
      ['git stash', 'deny'],
      ['git diff > out.patch', 'deny'],
      ['git diff --output=out.patch', 'deny'],
      ['git diff --no-index a b', 'deny'],
      ['git grep -Ovim x', 'deny'],
      ['git diff | tee out.patch', 'deny'],
      ['git diff | sort -o out', 'deny'],
      ['git status & rm -rf dist', 'deny'],
      ['echo $(rm x)', 'deny'],
      ['pnpm install', 'deny'],
      ['pnpm lint:fix', 'deny'],
      ['pnpm lint --fix', 'deny'],
      ['pnpm test -u', 'deny'],
      ['rm -rf dist', 'deny'],
      ['git status; rm x', 'deny'],
    ],
  },
};

let total = 0;
let fail = 0;
try {
  for (const [name, { input, cases, project }] of Object.entries(suites)) {
    for (const [value, want] of cases) {
      total++;
      const got = run(hook(name), input(value), project);
      if (got !== want) {
        fail++;
        console.log(`FAIL ${name}: want ${want}, got ${got}: ${value}`);
      }
    }
  }
} finally {
  rmSync(fixture, { recursive: true, force: true });
}
console.log(`${total - fail}/${total} passed`);
process.exit(fail ? 1 : 0);
