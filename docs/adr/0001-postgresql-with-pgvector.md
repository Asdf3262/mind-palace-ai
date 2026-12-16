# ADR-0001: PostgreSQL with pgvector as the single primary database

- **Status:** Accepted
- **Date:** 2026-12-15
- **Supersedes:** the initial proposal (discussion only, never recorded) to use MySQL with embeddings compared in application code

## Context

Mind Palace stores three kinds of data that must stay consistent with each other:

1. **Relational application data:** users, memories, rooms, tags, shares, suggestions.
2. **A graph:** typed links between memories, traversed outward from a selected node ("expand from this memory").
3. **Search data:** keyword search from phase 1, semantic (vector) search once the Guide arrives in phase 3.

The original stack named MySQL. Two problems surfaced while planning:

- Self-hosted MySQL can store a `VECTOR` column (MySQL 9), but indexed vector search is only available in Oracle's HeatWave service. Semantic search would mean brute-force similarity in application code, or a separate vector database.
- MySQL `FULLTEXT` is serviceable but has less control over ranking, weighting and query syntax than Postgres full-text search.

Requirements from the product owner: one primary database for data, relationships and vectors; no separate vector store unless genuinely necessary; minimal infrastructure and recurring cost; keep Prisma if practical (later revisited: see ADR-0006); keep the embedding provider replaceable.

## Decision

Use **PostgreSQL** with the **pgvector** extension as the only database.

- **Image:** the official `pgvector/pgvector` image (Postgres with pgvector preinstalled), pinned to an exact major version at scaffold time.
- **Extensions:** `vector` (embeddings) and `pg_trgm` (fuzzy title matching, "did you mean"). Both are enabled in the first migration with `CREATE EXTENSION IF NOT EXISTS`.
- **Keyword search:** native full-text search (`tsvector` + GIN index), from phase 1. See [ADR-0003](0003-search-strategy.md).
- **Vector search:** pgvector, from phase 3. No vector tables exist before then.
- **Graph traversal:** plain relational tables plus recursive CTEs. No graph database.
- **Background jobs** (embedding, URL fetching, suggestions), when needed: a Postgres-backed queue (for example pg-boss) instead of adding Redis.
- **ORM:** Drizzle, which models vector columns, vector indexes and generated search columns natively. See [ADR-0006](0006-drizzle-orm.md), which supersedes the earlier Prisma decision in ADR-0002.

## Why this fits Mind Palace

| Need | How Postgres covers it |
|---|---|
| Vector similarity with owner filtering | pgvector distance operators (`<=>` cosine), HNSW indexes, iterative index scans for filtered queries |
| Keyword search with ranking | `tsvector`, `setweight` (title > summary > body), `websearch_to_tsquery` (quotes, `-exclude`, `OR`), `ts_rank_cd`, `ts_headline` for snippets |
| Hybrid search | Keyword and vector results combined in one SQL query (reciprocal rank fusion), in one transaction, with one owner filter |
| Graph neighbourhoods | `WITH RECURSIVE` over the `links` table, depth-limited |
| Flexible AI payloads | `jsonb` for suggestion payloads, evidence and citations |
| Fuzzy matching | `pg_trgm` similarity on titles and tags |
| Lists of ids (AI audit log) | Native `uuid[]` arrays |
| Data integrity | Check constraints (for example `source_id <> target_id`), partial unique indexes, deferrable foreign keys |

### Scale check

A heavy personal knowledge base might have about 10,000 memories × about 5 chunks, so around 50,000 vectors. pgvector handles that comfortably on a small VPS, and an exact (unindexed) scan filtered by owner is fast enough at that size. A dedicated vector database earns its place at millions of vectors with high query volume, which is two to three orders of magnitude beyond this product.

### Cost

- **Self-hosted:** one container, the same image locally and in production. No licence or per-query cost.
- **Managed, if ever wanted:** most managed Postgres offerings support pgvector, many with free tiers, so the deployment target can change later without changing the database.

## Alternatives considered

| Option | Why not |
|---|---|
| **MySQL + similarity in app code** | Works at personal scale, but the search code is hand-written instead of indexed SQL, and keyword plus semantic fusion happens in application memory. Weaker FTS. |
| **MySQL HeatWave** | Managed and paid only, vendor lock-in, conflicts with the cost goal. |
| **MySQL/Postgres + Qdrant / Chroma / Weaviate** | An extra service to run, back up and keep consistent (dual writes, deletes and privacy guarantees across two stores). Not needed at this scale. |
| **SQLite + sqlite-vec** | Very simple, but a weaker fit for multi-user sharing, concurrent jobs and a hosted demo. |
| **Neo4j (graph DB)** | The graph is small and its queries are shallow (one to three hops). Recursive CTEs are sufficient, and a second database would be needed for everything else. |

## Consequences

**Positive**
- One database to run, back up, migrate and secure. Deleting a memory removes its text, links and embeddings in one transaction, which matters for privacy promises.
- Better keyword search than MySQL from day one, with no AI cost.
- The upgrade path to semantic and hybrid search needs no new infrastructure.

**Negative and risks**
- The ORM has to handle pgvector and full-text features well. This drove the move from Prisma to Drizzle ([ADR-0006](0006-drizzle-orm.md)). Full-text ranking, hybrid fusion and recursive graph queries are still written with Drizzle's `sql` template.
- The developer (the project owner) knows MySQL better than Postgres. That's acceptable: the differences that matter here are confined to the search repository.
- pgvector has to be present in every environment. Using the `pgvector/pgvector` image everywhere (dev, CI, production) removes the risk.

## Revisit when

- Vector count passes about 1M, or p95 semantic query latency exceeds about 200 ms on production hardware.
- A required feature needs something Postgres cannot provide efficiently.
