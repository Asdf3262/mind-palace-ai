# Mind Palace

**Your mind, made visible.**

Mind Palace is a personal second brain: capture notes, ideas, articles and bookmarks, connect them, and explore your knowledge as an immersive graph. An AI Guide answers questions grounded in what you've saved, with clickable sources. It suggests connections and never edits your knowledge on its own.

> **Status:** planning. Architecture and decisions are documented; the application scaffold is next.

![Mind Palace concept](docs/design/inspiration/mind-palace-concept-1.jpg)

## Stack

| Layer | Choice |
|---|---|
| Backend | NestJS · Drizzle ORM · PostgreSQL + pgvector |
| Frontend | Next.js · Tailwind CSS |
| AI | Claude API (Guide, suggestions) · replaceable embedding provider |
| Infra | Docker Compose · Nginx · pnpm + Turborepo |

Why these choices: see the [architecture decision records](docs/adr/README.md).

## Documentation

- [Product vision](docs/product/vision.md)
- [Architecture overview](docs/architecture/overview.md)
- [Data model](docs/architecture/data-model.md)
- [Decisions (ADRs)](docs/adr/README.md)
- [Open questions](docs/open-questions.md)

## Built with Claude Code

This repository is developed with Claude Code as a working partner, using a deliberate setup: project instructions, specialised subagents, skills and guard hooks. Read [docs/ai-workflow.md](docs/ai-workflow.md) for how it's organised and why. Commits made with Claude carry a `Co-Authored-By` trailer.
