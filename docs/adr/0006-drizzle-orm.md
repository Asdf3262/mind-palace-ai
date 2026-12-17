# ADR-0006: Drizzle ORM for schema, migrations and queries

- **Status:** Accepted
- **Date:** 2026-12-15
- **Supersedes:** [ADR-0002](0002-prisma-with-typed-raw-sql.md) (Prisma with typed raw SQL)
- **Related:** [ADR-0001](0001-postgresql-with-pgvector.md), [ADR-0003](0003-search-strategy.md), [ADR-0007](0007-toolchain.md)

> **Correction, 2026-12-16 (at scaffold time).** This ADR first said "Drizzle ORM 1.x" and "Drizzle reached 1.0 recently". The npm registry shows otherwise: the stable `latest` is 0.45.4, and 1.0 is at `1.0.0-rc.6` (Nov 20, 2026), with no published date for stable. Drizzle's docs now describe 1.0. The owner chose **1.0.0-rc.6, pinned exactly**, moving to 1.0 stable when it ships. That is the same release-candidate risk this ADR held against Prisma 8. The difference: Drizzle's other advantages stand on their own, the docs match the code, and there is no 0.x → 1.0 migration later. The decision is otherwise unchanged; the corrected statements are marked below.

## Context

ADR-0001 moved Mind Palace to PostgreSQL + pgvector. The features that matter most to this product are vector columns, vector indexes, a generated and weighted `tsvector`, GIN indexes and recursive graph queries. Those are exactly the parts Prisma handles worst:

- **Prisma 7 (stable):** `vector` and `tsvector` are `Unsupported` types the client can't read or write. Their indexes and generated columns have to be hand-written migration SQL, with a real risk that later migrations treat them as drift and try to drop them (see ADR-0002).
- **Prisma 8:** adds official pgvector support (`@prisma/orm-extension-pgvector`), but as of December 2026 it is still a release candidate and a large rewrite. Building a long-lived project on it now means absorbing pre-GA churn.

## Decision

Use **Drizzle ORM 1.0** (release candidate `1.0.0-rc.6` until 1.0 is stable; *corrected 2026-12-16*) with **drizzle-kit** migrations, and the `node-postgres` (`pg`) driver.

1. **The schema is TypeScript** (`apps/api/src/database/schema/*.ts`) and describes the *whole* database, including the parts Prisma could not:
   ```ts
   export const memoryChunks = pgTable('memory_chunks', {
     id: uuid().primaryKey(),
     memoryId: uuid().notNull().references(() => memories.id, { onDelete: 'cascade' }),
     ownerId: uuid().notNull(),
     embedding: vector({ dimensions: 1024 }).notNull(), // N decided in phase 3 (ADR-0004)
     embeddingModel: text().notNull(),
     // …
   }, (t) => [
     // added only when measurements justify it (ADR-0003)
     // index('memory_chunks_embedding_hnsw').using('hnsw', t.embedding.op('vector_cosine_ops')),
   ]);
   ```
   `tsvector` is a small `customType`, with `generatedAlwaysAs(sql\`setweight(…)\`)` for the weighted search column and a GIN index declared next to it.
2. **Migrations:** `drizzle-kit generate` produces SQL migrations, which are committed and reviewed like code. **Every generated SQL file is read in review**, not just the TypeScript diff. `drizzle-kit push` is for throwaway local experiments only, never for shared environments. Things drizzle-kit doesn't generate (for example `CREATE EXTENSION vector, pg_trgm`) go in a custom migration (`drizzle-kit generate --custom`).
3. **Queries:**
   - CRUD and relations: Drizzle's query builder and relational query API.
   - Vector similarity: `cosineDistance()` / `sql` with typed columns.
   - Full-text search, RRF fusion and recursive graph CTEs: the `sql` template. It stays parameterised (never string-concatenated) and still references schema columns, so renames are type-checked.
   - All of these sit behind repository classes (`MemoriesRepository`, `SearchRepository`, `GraphRepository`). Services never build queries themselves.
4. **NestJS integration:** a global `DatabaseModule` provides the Drizzle instance under an injection token, built from the validated environment (`loadEnv()` in `apps/api/src/config/env.ts`; *corrected 2026-12-16*, previously "`ConfigService`"). NestJS has no first-party module for Drizzle, or for Prisma; both integrate through a small custom provider like this.
5. **Versions are pinned exactly.** `drizzle-orm` and `drizzle-kit` stay on the same exact release. Upgrades are deliberate, including rc → stable, and the generated SQL is checked with each one. (*Corrected 2026-12-16*: this previously said Drizzle had reached 1.0.)

## Alternatives considered

| Option | Why not |
|---|---|
| **Prisma 7 + typed raw SQL** (ADR-0002) | Works, but the most important part of the schema sits outside the ORM, with a migration-drift risk around search and vector objects. |
| **Prisma 8 + pgvector extension** | The right features, but release-candidate status and a major rewrite. Worth re-evaluating once 8.x is stable and proven. |
| **Kysely** | Excellent typed SQL, but no schema or migration story of its own; more pieces to assemble. |
| **TypeORM** | Weaker type safety and less active maintenance; not recommended for new projects. |
| **MikroORM** | Solid and Nest-friendly, but weaker pgvector support and a heavier conceptual model than this project needs. |

## Consequences

**Positive**
- One source of truth: the TypeScript schema matches the real database, including vector and search objects. The drift risk from ADR-0002 is gone.
- No code generation step. Types come straight from the schema, which keeps the dev loop and CI fast.
- Queries read close to SQL, which suits a search- and graph-heavy app and keeps Postgres features within reach.

**Negative and risks**
- **Learning curve:** the owner's experience is mainly with Prisma. Drizzle is SQL-shaped, so the transfer is mostly about API names, and the patterns go in `apps/api/CLAUDE.md` and a skill.
- **drizzle-kit edge cases** around generated columns and custom types are possible. Mitigation: review generated SQL, and run integration tests against a real `pgvector/pgvector` container in CI.
- **Relational queries** are slightly less ergonomic than Prisma's `include`. Acceptable.

## Revisit when

- Prisma 8 is stable and proven, *and* Drizzle has become a measurable source of friction.
