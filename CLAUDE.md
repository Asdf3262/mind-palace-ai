# Mind Palace

A personal second brain: capture knowledge, connect it, explore it as a graph, and ask an AI Guide grounded in what was saved. Portfolio project. Code quality, decisions and the AI-assisted workflow are all on display.

**Status:** monorepo scaffolded (health check, contracts pipeline, Docker). Phase 1 features start with `/spec`.

## Commands

Run from the repo root. Toolchain and why: ADR-0007.

| Command                       | Does                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                | Install. pnpm 12 enforces a minimum release age and build approvals (`pnpm-workspace.yaml`); don't add exclusions to get around them. |
| `pnpm check`                  | Lint + typecheck + tests in every package. **Run before calling work done.**                                                          |
| `pnpm build`                  | Build everything                                                                                                                      |
| `pnpm dev`                    | API on :3001 (Swagger at `/api/docs`), web on :3000. Needs Postgres and a `.env`.                                                     |
| `pnpm db:up` / `pnpm db:down` | Start / stop local Postgres + pgvector (Docker)                                                                                       |
| `pnpm db:generate`            | `drizzle-kit generate` after a schema change; then **read the SQL**                                                                   |
| `pnpm db:migrate`             | Apply migrations                                                                                                                      |
| `pnpm contracts`              | API → `openapi.json` → typed client in `packages/contracts`. Run after changing a controller or DTO, and commit the result.           |
| `pnpm format`                 | Prettier                                                                                                                              |

Layout: `apps/api` (NestJS, ESM: relative imports end in `.js`), `apps/web` (Next.js App Router), `packages/contracts`, `packages/config`, `infra/docker`.

## Read before deciding

| When you are…                         | Read                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Doing anything product-facing         | `docs/product/vision.md` (source of truth for intent)                                          |
| Touching architecture, data or search | `docs/architecture/overview.md`, `docs/architecture/data-model.md`                             |
| Making a technical choice             | `docs/adr/README.md`. Don't contradict an accepted ADR; propose a superseding one with `/adr`. |
| Unsure about scope                    | `docs/open-questions.md` (current defaults for undecided items)                                |

Stack (decided): NestJS · Drizzle ORM · PostgreSQL + pgvector · Next.js · Tailwind · Docker Compose · Nginx · Claude API. pnpm + Turborepo monorepo.

## Non-negotiables

1. **AI writes are suggestions** (ADR-0005). AI code paths only write to `suggestions`. Links, tags, summaries and memories change only through user actions.
2. **Owner scoping:** every user-owned query filters by `owner_id`. No exceptions, including raw `sql` queries.
3. **`ai_excluded` content never leaves the server** for an external AI call, and every external AI call is logged.
4. **Raw SQL is always parameterised.** Use Drizzle's `sql` template, never string concatenation.
5. **Migrations:** generate with drizzle-kit, read the generated SQL, and never edit a committed migration.
6. **Secrets:** never read, print or write `.env` files. Document variables in `.env.example`.
7. **Start useful, then become intelligent:** features in phases 1–2 must work with no AI provider configured.

## How we work

- **Features:** `/spec` first (spec in `docs/specs/`), then implement, then the `code-reviewer` agent reviews before commit.
- **Decisions:** anything a future reader would ask "why?" about gets an ADR via `/adr`. Verify library and version claims against current docs, not memory, and date them.
- **Verify, don't assume:** a task is done when typecheck, lint and tests pass, not when the code looks right.
- **Commits:** small and focused, Conventional Commits (`feat(api): …`, `docs(adr): …`), with a `Co-Authored-By` trailer when Claude helped. Never push, open PRs or create remote repos without the owner's explicit go-ahead.
- **Scope:** do what was asked. Note other improvements instead of making them.

## Claude Code setup

| Piece                                                                 | Purpose                                                                       |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `.claude/agents/code-reviewer.md`                                     | Read-only review of a diff against ADRs, invariants and conventions           |
| `.claude/agents/architect.md`                                         | Thinks before code: specs, ADR drafts, trade-offs. Writes only under `docs/`. |
| `.claude/skills/adr/`                                                 | `/adr`: record or supersede a decision and keep the index consistent          |
| `.claude/skills/spec/`                                                | `/spec`: turn a feature idea into a reviewable spec                           |
| `.claude/hooks/guard-bash.mjs`                                        | Blocks destructive shell commands and `.env` reads                            |
| `.claude/hooks/protect-files.mjs`                                     | Blocks edits to `.env`, lockfile, `.git/` and committed migrations            |
| `.claude/hooks/architect-docs-only.mjs`, `reviewer-readonly-bash.mjs` | Agent-scoped (declared in agent frontmatter): enforce each agent's limits     |

After changing a hook, run `node .claude/hooks/test-hooks.mjs`. Rationale and roadmap: `docs/ai-workflow.md`.

## Environment

Developed on Windows (Git Bash + PowerShell), with LF line endings enforced by `.gitattributes`. Node 22 (≥ 22.22.3), pnpm through Corepack.
