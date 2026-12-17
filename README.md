# Mind Palace

**Your mind, made visible.**

Mind Palace is a personal second brain: capture notes, ideas, articles and bookmarks, connect them, and explore your knowledge as an immersive graph. An AI Guide answers questions grounded in what you've saved, with clickable sources. It suggests connections and never edits your knowledge on its own.

> **Status:** early development. The monorepo is scaffolded: API health check, typed API contract, Docker stack. Phase 1 features (memories, rooms, tags, links, keyword search) are next.

![Mind Palace concept](docs/design/inspiration/mind-palace-concept-1.jpg)

## Stack

| Layer    | Choice                                                           |
| -------- | ---------------------------------------------------------------- |
| Backend  | NestJS · Drizzle ORM · PostgreSQL + pgvector                     |
| Frontend | Next.js · Tailwind CSS                                           |
| AI       | Claude API (Guide, suggestions) · replaceable embedding provider |
| Infra    | Docker Compose · Nginx · pnpm + Turborepo                        |

Why these choices: see the [architecture decision records](docs/adr/README.md).

## Getting started

Needs Node 22 (≥ 22.22.3) and Docker.

```sh
corepack enable pnpm
pnpm install
cp .env.example .env      # then set POSTGRES_PASSWORD and the matching DATABASE_URL
pnpm db:up                # PostgreSQL 18 + pgvector
pnpm db:migrate
pnpm dev                  # web: http://localhost:3000 · API docs: http://localhost:3001/api/docs
```

`pnpm check` runs lint, typecheck and tests across the workspace. To run the whole stack behind Nginx on http://localhost:8080:

```sh
docker compose --project-directory . -f infra/docker/compose.yaml --profile full up --build
```

```
apps/api            NestJS API (ESM) · Drizzle · migrations in apps/api/drizzle
apps/web            Next.js App Router · Tailwind
packages/contracts  Typed API client generated from the API's OpenAPI document
packages/config     Shared TypeScript and ESLint config
infra/docker        Compose, Dockerfiles, Nginx
```

## Documentation

- [Product vision](docs/product/vision.md)
- [Architecture overview](docs/architecture/overview.md)
- [Data model](docs/architecture/data-model.md)
- [Decisions (ADRs)](docs/adr/README.md)
- [Open questions](docs/open-questions.md)

## Built with Claude Code

This repository is developed with Claude Code as a working partner, using a deliberate setup: project instructions, specialised subagents, skills and guard hooks. Read [docs/ai-workflow.md](docs/ai-workflow.md) for how it's organised and why. Commits made with Claude carry a `Co-Authored-By` trailer.
