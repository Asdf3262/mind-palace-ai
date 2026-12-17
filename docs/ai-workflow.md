# AI-assisted workflow

Mind Palace is built with [Claude Code](https://claude.com/claude-code) as a working partner. This document explains how the collaboration is organised, why it's set up this way, and what has been learned. It's part of the project, not an afterthought.

## Principles

1. **The human decides; the AI proposes and executes.** Product direction, accepted ADRs, pushes and anything outward-facing are the owner's call. This mirrors the product's own rule that AI writes are suggestions (ADR-0005).
2. **Docs are the shared memory.** The vision, ADRs, data model and open questions are what every session and agent reads first. Decisions made in conversation are written down, so they survive the conversation.
3. **Enforce with hooks and permissions, guide with instructions.** Anything that must *always* hold, such as never reading secrets, never running destructive commands or never pushing unasked, is a permission rule or a deterministic hook with tests. Everything else is guidance in `CLAUDE.md`. Guards fail closed: if a guard hook can't start, crashes or times out, the tool call is blocked, not waved through (`onFailure: "block"`, checked live with a deliberately missing hook script).
4. **Subagents are for context isolation and least privilege, not role-play.** The main session orchestrates. A subagent exists only when a separate context window or a restricted toolset makes the result better: a reviewer that can't edit, or an architect that can only write docs.
5. **Verify, don't assume.** Claims about libraries are checked against current docs and dated. Work is done when checks pass.

## Current setup

| Piece | What it does | Why |
|---|---|---|
| [`CLAUDE.md`](../CLAUDE.md) | Short project brief: where the truth lives, the rules that can't be broken, how we work | Loaded every session. Kept short, because long instruction files get ignored. |
| [`code-reviewer`](../.claude/agents/code-reviewer.md) agent | Reviews diffs against ADRs and invariants. Has no edit tools, and an agent-scoped hook limits its shell to read-only git and the check scripts | Separates the one who writes from the one who checks. A fresh context sees the change the way a reviewer would. |
| [`architect`](../.claude/agents/architect.md) agent | Specs and ADR drafts. An agent-scoped hook stops it writing outside `docs/` | Design happens before code and is captured in a reviewable form |
| [`/adr`](../.claude/skills/adr/SKILL.md) skill | Records or supersedes a decision and keeps cross-references consistent | Superseding a decision touches many docs; a procedure keeps that reliable |
| [`/spec`](../.claude/skills/spec/SKILL.md) skill | Feature idea → spec with testable acceptance criteria | Gives implementation and review a shared definition of done |
| [`guard-bash`](../.claude/hooks/guard-bash.mjs) hook | Blocks force-push, hard reset, recursive deletes of roots, `drizzle-kit push`, volume deletion, destructive SQL and any command that names a `.env` file. Forces a prompt for `git push` and `gh` writes, from either shell | Irreversible actions need a human. It parses commands rather than matching raw text, so a commit message that *mentions* a dangerous command isn't blocked. Still best effort, not a sandbox: a program that opens `.env` itself gets past it. |
| [`protect-files`](../.claude/hooks/protect-files.mjs) hook | Blocks edits to `.env`, the lockfile, `.git/` and committed migrations and snapshots | These have a correct owner other than the AI (the user, pnpm, git, the migration history) |
| [`architect-docs-only`](../.claude/hooks/architect-docs-only.mjs), [`reviewer-readonly-bash`](../.claude/hooks/reviewer-readonly-bash.mjs) hooks | Declared in the agents' own frontmatter, so they apply only while that agent runs | Least privilege enforced, not just requested in the prompt. Checked live: a `git stash list` from the reviewer was blocked by its hook. |
| [`test-hooks`](../.claude/hooks/test-hooks.mjs) | Regression tests for all four hooks, including near-misses that must stay allowed | A guard that silently stops matching is worse than none |
| [`settings.json`](../.claude/settings.json) | Allow-lists read-only and check commands; always asks before `git push` and `gh` repo, PR and release commands (backed up by `guard-bash`, which also covers the PowerShell tool); denies reading or editing `.env*` except `.env.example` | Fewer interruptions for safe actions, a human in the loop for outward-facing ones, hard stops for secrets |

## Planned (once the code exists)

Stack-specific pieces wait for real paths and commands, so they're written against the code rather than guessed:

- **`api-engineer` and `web-engineer` agents,** plus `apps/api/CLAUDE.md` (NestJS + Drizzle patterns) and `apps/web/CLAUDE.md` (design tokens, component conventions).
- **`/migration` skill:** a safe Drizzle migration procedure (generate → read the SQL → test against real Postgres).
- **`/feature` skill:** the full loop of spec → implementation in parallel worktrees → review → PR.
- **Format-on-edit hook,** once Prettier and ESLint are installed.
- **`design-reviewer` agent:** uses Playwright to take screenshots of the UI and check them against the visual principles in the vision.
- **Guide evals:** a test suite asserting that the AI Guide cites real sources, admits gaps and never invents connections.
- **Claude PR review in CI** (open question Q-08).

## Decision log highlights

Planning was done in conversation with Claude, and the results were captured as ADRs. Two decisions changed after discussion, which is the point of writing them down:

- **MySQL → PostgreSQL + pgvector** ([ADR-0001](adr/0001-postgresql-with-pgvector.md)): self-hosted MySQL can't do indexed vector search, and one database beats two.
- **Prisma → Drizzle** ([ADR-0006](adr/0006-drizzle-orm.md)): Prisma's stable release can't model vector or full-text columns natively, and its pgvector-capable major version was still a release candidate (verified against Prisma's changelog, December 2026). The superseded [ADR-0002](adr/0002-prisma-with-typed-raw-sql.md) is kept to show the reasoning.

## Lessons learned

*Filled in as the project progresses: what worked, what the AI got wrong, and which rule, hook or doc was added in response.*

- **2026-12-16: review the guardrails like code.** A review of the first setup found three problems:
  - The guards failed open: a crashed hook let the command run.
  - "Never push" and the agents' limits were only instructions.
  - The `.env` deny list named files one by one, so `.env.staging` was readable.

  Fixes: `onFailure: block` on every guard, `ask` rules for pushes and PRs, agent-scoped hooks, and a pattern deny with a `!` carve-out for `.env.example`. The first spelling of the carve-out (`!./**/.env.example`) silently matched nothing and left `.env.example` denied. Only a live test showed it, so permission rules now get a live check, not just a JSON parse.
- **Then the `code-reviewer` agent reviewed the fixes and requested changes.** Its findings:
  - A blocker: `git diff --no-index .env.example .env` was auto-allowed and printed the secrets.
  - `/bin/rm -rf /` slipped through.
  - A single `&` chained a write onto the reviewer's read-only allowlist.
  - The migration guard was case-sensitive on a case-insensitive filesystem.

  The lesson: a denylist of "commands that read files" always misses one. The `.env` rule was inverted: any command that names a `.env` file is denied, except a short list known not to print it.
- **Guards have false positives too.** The first, regex-based guard blocked a script that only *wrote* the words "drizzle-kit push" into this document. It also blocked commit messages that mentioned a dangerous command. Rules now run on parsed commands, so quoted text is just text.
- **Agent hooks need a fresh agent load.** During the first review the reviewer's hook didn't fire. That agent had been loaded before the hook was added to its frontmatter. A later run of the same agent was blocked as expected.
- **2026-12-16: "verify against current docs" caught a wrong ADR.** ADR-0006 said "Drizzle 1.x", based on a web search during planning. At scaffold time the npm registry showed 1.0 was still a release candidate. The fix was a dated correction in the ADR and an explicit decision by the owner (pin the rc), not a quiet version bump. The registry is now the first source for version claims.
- **The package manager is part of the supply-chain story.** pnpm 12 refused releases younger than its minimum age, and asked before running build scripts. It also flagged a dependency (drizzle-kit) that wanted to install **agent skills** into the project. That would be third-party instructions for Claude, so it was denied, and the decision is recorded in `pnpm-workspace.yaml`. When pnpm offered to exclude the too-fresh releases from the policy, the fix was to pin day-older versions instead.
- **Green checks aren't a running system.** With lint, typecheck, unit tests and builds all passing, the first live run still found two bugs:
  - **IPv6 vs IPv4:** `localhost` resolved to IPv6 `::1`, but Postgres was published on IPv4 only.
  - **A crash on database restart:** stopping Postgres crashed the API. node-postgres emits an `error` event when the server drops an idle connection, and nothing was listening for it.

  Both now have fixes, and the crash has a regression test. The code reviewer also caught a Docker build blocker (`pnpm deploy` without `--legacy`) by reading alone, before Docker was available.
- **Settings reload isn't instant.** Right after a hook was removed from `settings.json`, the next tool call still ran it. Wait a moment before testing a settings change live.
