# Architecture overview

> Status: **proposal** — revisited as the product is honed. Decisions are recorded in [`../adr`](../adr/README.md).
> Last updated: 2026-12-15

## Goals that shape the architecture

From the [product vision](../product/vision.md), the constraints that matter most technically:

1. **Start useful, then become intelligent.** Everything except the Guide and Insights must work with no AI provider configured.
2. **The user stays in control.** AI never writes to knowledge directly; it produces suggestions ([ADR-0005](../adr/0005-ai-writes-are-suggestions.md)).
3. **Private by default.** Every query is scoped to an owner; sharing is explicit and revocable.
4. **Simple and cheap to run.** One database, few services, no paid dependency before it earns its place.

## System at a glance

```mermaid
flowchart LR
    browser([Browser]) --> nginx[Nginx<br/>reverse proxy, TLS]
    nginx -->|/| web[apps/web<br/>Next.js + Tailwind]
    nginx -->|/api| api[apps/api<br/>NestJS]
    web -->|typed client from OpenAPI| api
    api -->|Drizzle ORM| pg[(PostgreSQL<br/>+ pgvector)]
    api -. phase 3 .-> claude[Claude API<br/>Guide, suggestions]
    api -. phase 3, replaceable .-> emb[Embedding provider<br/>local first, paid optional]
```

**Services in Docker Compose:** `postgres`, `api`, `web`, `nginx`. That's it.
No Redis, no separate vector store, no search engine. Background work (embedding, URL fetching, suggestion generation) runs in the API process using a Postgres-backed job queue when it becomes necessary ([ADR-0001](../adr/0001-postgresql-with-pgvector.md)).

## Monorepo layout

```
apps/
  api/            NestJS — REST API, auth, domain modules, jobs
  web/            Next.js (App Router) + Tailwind — UI, graph
packages/
  contracts/      OpenAPI-generated types + client used by web
  config/         shared tsconfig / eslint / prettier
docs/
  product/        vision, feature specs
  architecture/   this file, data model
  adr/            architecture decision records
infra/
  docker/         Dockerfiles, compose, nginx config
```

Tooling: pnpm workspaces + Turborepo. TypeScript end to end.

## Backend modules (NestJS)

| Module | Responsibility | Phase |
|---|---|---|
| `auth` | Registration, login, sessions (httpOnly cookies, argon2) | 1 |
| `memories` | CRUD for memories (notes, ideas, articles, bookmarks, …) | 1 |
| `rooms` | Collections / subjects | 1 |
| `tags` | Free-form labels | 1 |
| `links` | Typed, user-created connections between memories | 1 |
| `search` | Keyword search (Postgres FTS); hybrid search later ([ADR-0003](../adr/0003-search-strategy.md)) | 1 → 3 |
| `graph` | Graph projections for Explore: neighbourhoods, room clusters, filters | 2 |
| `ingestion` | Fetch + extract readable text from URLs (SSRF-safe) | 2 |
| `ai` | Provider ports: `LlmProvider` (Claude), `EmbeddingProvider` ([ADR-0004](../adr/0004-replaceable-embedding-provider.md)) | 3 |
| `suggestions` | AI-proposed links/tags/summaries awaiting the user's decision | 3 |
| `guide` | Grounded Q&A with citations over the user's knowledge | 3 |
| `audit` | Log of what was sent to external AI, and why | 3 |
| `sharing` | Revocable shares of memories/rooms | 4 |

Data access goes through Drizzle ([ADR-0006](../adr/0006-drizzle-orm.md)). A global `DatabaseModule` provides the Drizzle instance, and services use repository classes rather than building queries themselves. Search ranking, hybrid fusion and graph traversal live in `SearchRepository` and `GraphRepository`, using Drizzle's parameterised `sql` template.

## Delivery phases

| Phase | Delivers | AI needed? |
|---|---|---|
| **1 — Foundation** | Auth, Memories, Rooms, Tags, manual Links, keyword search | No |
| **2 — Explore** | Knowledge graph (2D WebGL, semantic zoom), URL ingestion, Timeline basics | No |
| **3 — Guide** | Embeddings, hybrid search, Guide with citations, suggestions, AI audit log | Yes |
| **4 — Insights & sharing** | Recurring themes, contradictions, sharing, polish | Yes |

Phases 1–2 produce a complete, useful product with zero AI cost — matching "start useful, then become intelligent".

## Cross-cutting decisions

- **Ownership scoping:** every user-owned table carries `owner_id`; every repository method requires it. Considered for later: Postgres row-level security as defence in depth.
- **Soft delete** for memories (`deleted_at`) so the Timeline and undo work; hard delete is an explicit user action.
- **IDs:** UUIDv7 (time-ordered → good index locality, safe to expose).
- **API contract:** Nest generates OpenAPI; `packages/contracts` generates the web client. CI fails if the contract drifts.
- **Configuration:** AI features are off unless keys are configured; the UI degrades gracefully.
