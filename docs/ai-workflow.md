# AI-assisted workflow

Mind Palace is built with [Claude Code](https://claude.com/claude-code) as a working partner. This document explains how the collaboration is organised, why it's set up this way, and what has been learned. It's part of the project, not an afterthought.

## Principles

1. **The human decides; the AI proposes and executes.** Product direction, accepted ADRs, pushes and anything outward-facing are the owner's call. This mirrors the product's own rule that AI writes are suggestions (ADR-0005).
2. **Docs are the shared memory.** The vision, ADRs, data model and open questions are what every session and agent reads first. Decisions made in conversation are written down, so they survive the conversation.
3. **Enforce with hooks, guide with instructions.** Anything that must *always* hold, such as never reading secrets or never running destructive commands, is a deterministic hook with tests. Everything else is guidance in `CLAUDE.md`.
4. **Subagents are for context isolation and least privilege, not role-play.** The main session orchestrates. A subagent exists only when a separate context window or a restricted toolset makes the result better: a reviewer that can't edit, or an architect that can only write docs.
5. **Verify, don't assume.** Claims about libraries are checked against current docs and dated. Work is done when checks pass.

## Current setup

| Piece | What it does | Why |
|---|---|---|
| [`CLAUDE.md`](../CLAUDE.md) | Short project brief: where the truth lives, the rules that can't be broken, how we work | Loaded every session. Kept short, because long instruction files get ignored. |
| [`code-reviewer`](../.claude/agents/code-reviewer.md) agent | Reviews diffs against ADRs and invariants; read-only | Separates the one who writes from the one who checks. A fresh context sees the change the way a reviewer would. |
| [`architect`](../.claude/agents/architect.md) agent | Specs and ADR drafts; writes only under `docs/` | Design happens before code and is captured in a reviewable form |
| [`/adr`](../.claude/skills/adr/SKILL.md) skill | Records or supersedes a decision and keeps cross-references consistent | Superseding a decision touches many docs; a procedure keeps that reliable |
| [`/spec`](../.claude/skills/spec/SKILL.md) skill | Feature idea → spec with testable acceptance criteria | Gives implementation and review a shared definition of done |
| [`guard-bash`](../.claude/hooks/guard-bash.mjs) hook | Blocks force-push, hard reset, `drizzle-kit push`, volume deletion, destructive SQL and `.env` reads | Irreversible actions need a human |
| [`protect-files`](../.claude/hooks/protect-files.mjs) hook | Blocks edits to `.env`, the lockfile, `.git/` and committed migrations | These have a correct owner other than the AI (the user, pnpm, git, the migration history) |
| [`test-hooks`](../.claude/hooks/test-hooks.mjs) | Regression tests for both hooks | A guard that silently stops matching is worse than none |
| [`settings.json`](../.claude/settings.json) | Allow-lists read-only and check commands; denies reading env files | Fewer interruptions for safe actions, hard stops for unsafe ones |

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
