# ADR-0002: Prisma as the ORM, with typed raw SQL for search and vectors

- **Status:** Superseded by [ADR-0006](0006-drizzle-orm.md) (Drizzle ORM)
- **Date:** 2026-12-15

> Kept for history. The project uses Drizzle; nothing below is current.
- **Related:** [ADR-0001](0001-postgresql-with-pgvector.md), [ADR-0003](0003-search-strategy.md)

## Context

Prisma gives Mind Palace a good developer experience for the 90% case: schema-first modelling, migrations, a generated type-safe client, and familiarity for the project owner. But some of the Postgres features we chose are things Prisma cannot express:

- `vector(n)` columns and pgvector operators (`<=>`).
- `tsvector` generated columns, GIN indexes on them, and `websearch_to_tsquery` / `ts_rank_cd`.
- HNSW indexes with operator classes.
- Recursive CTEs for graph neighbourhoods.

## Decision

Keep **Prisma** for schema, migrations and ordinary CRUD. Use **typed raw SQL** for the rest, under three rules:

1. **Schema:** such columns are declared with `Unsupported("…")` in `schema.prisma`. That keeps them visible to readers and to migrations, even though the Prisma client cannot read or write them.
   ```prisma
   model Memory {
     // …
     searchVector Unsupported("tsvector")? @map("search_vector")
   }
   ```
2. **DDL Prisma can't generate:** generated columns, GIN and HNSW indexes, and extensions go into hand-edited migration SQL (`prisma migrate dev --create-only`, then edit). Each one gets a comment explaining why.
3. **Queries:** vector, full-text and recursive queries live as `.sql` files used through Prisma **TypedSQL**, which generates typed functions from the SQL. If TypedSQL can't express a query, use `$queryRaw` tagged templates, which are parameterised and never string-concatenated. All of these sit behind repository classes (`SearchRepository`, `GraphRepository`), so services never see raw SQL.

Embeddings are written with a single parameterised `INSERT … VALUES ($1::vector)` in the embedding repository.

## Alternatives considered

| Option | Why not |
|---|---|
| **Drizzle ORM** | Strong Postgres and pgvector support with no raw-SQL split. But it moves away from the owner's chosen stack and adds a learning curve, while the raw-SQL surface here is small (about 5–10 queries). Worth revisiting if that surface grows a lot. |
| **Kysely alongside Prisma** | Type-safe query building for the raw parts. Two query tools is more than this needs; TypedSQL covers it. |
| **Prisma only, no vectors** (embeddings elsewhere) | That reintroduces a second store, which contradicts ADR-0001. |

## Consequences

- **Positive:** a familiar workflow for most of the code. The Postgres-specific parts stay explicit, reviewed and type-checked, and are contained in one place.
- **Risk, migration drift:** Prisma may treat indexes and generated columns it doesn't know about as drift and try to drop them in later migrations. **This must be checked at scaffold time.** Mitigations, in order of preference:
  1. Declare everything Prisma *can* represent (`Unsupported` columns, `@@index` where possible).
  2. Add a CI check that runs `prisma migrate diff` and fails if a generated migration drops search or vector objects.
  3. If drift is unavoidable, keep the affected DDL in a separate, idempotent post-migration SQL step.
- **Risk, Prisma version churn:** Prisma's major releases have changed configuration and client generation. Pin versions, and verify TypedSQL and extension handling against the installed version, not against this document.
- **Testing:** raw SQL repositories get integration tests against a real `pgvector/pgvector` container (Testcontainers or Compose), never mocks.
