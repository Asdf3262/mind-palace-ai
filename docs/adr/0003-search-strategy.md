# ADR-0003: Search, keyword first, hybrid when the Guide arrives

- **Status:** Accepted
- **Date:** 2026-12-15
- **Related:** [ADR-0001](0001-postgresql-with-pgvector.md), [ADR-0004](0004-replaceable-embedding-provider.md)

## Context

Search has to be useful from phase 1, with no AI provider. Semantic search is needed in phase 3 for two things: the Guide's retrieval, and "related memories" that don't share keywords. Keyword search keeps its own value after that: exact terms, names and code identifiers match lexically, not semantically.

## Decision

### Phase 1: Postgres full-text search

- A stored **generated** `search_vector tsvector` column on `memories`, weighted:
  - **A:** title
  - **B:** summary and tags (tags denormalised into a text column, maintained on write)
  - **C:** body
- A GIN index on `search_vector`.
- Queries use `websearch_to_tsquery`, so users can write `"exact phrase"`, `-exclude` and `or`. Results are ranked with `ts_rank_cd` and given snippets with `ts_headline`.
- **Text search configuration:** `simple` by default, which is language-neutral with no stemming, because the knowledge base may be in more than one language. Switching to a language config (for example `english`) is a one-migration change once the languages in use are known. See open question Q-03 in [open-questions.md](../open-questions.md).
- **Fuzzy fallback:** `pg_trgm` similarity on titles when FTS returns nothing ("did you mean…").
- Every query is filtered by `owner_id` and `deleted_at IS NULL`.

### Phase 3: hybrid search

- Embeddings live in `memory_chunks` (see the [data model](../architecture/data-model.md)). Memories are chunked so long articles retrieve the right passage.
- Keyword and vector candidates are merged with **reciprocal rank fusion (RRF)** in a single SQL query. RRF needs no score normalisation and no tuning beyond one constant `k`, about 60.

  ```sql
  -- sketch, not final
  WITH q AS (SELECT websearch_to_tsquery('simple', $1) AS tsq),
  kw AS (
    SELECT m.id, row_number() OVER (ORDER BY ts_rank_cd(m.search_vector, q.tsq) DESC) AS rnk
    FROM memories m, q
    WHERE m.owner_id = $2 AND m.deleted_at IS NULL AND m.search_vector @@ q.tsq
    ORDER BY rnk LIMIT 50
  ),
  sem AS (
    SELECT memory_id AS id, row_number() OVER (ORDER BY min(embedding <=> $3::vector)) AS rnk
    FROM memory_chunks
    WHERE owner_id = $2 AND embedding_model = $4
    GROUP BY memory_id
    ORDER BY rnk LIMIT 50
  )
  SELECT id, sum(1.0 / (60 + rnk)) AS score
  FROM (SELECT * FROM kw UNION ALL SELECT * FROM sem) c
  GROUP BY id ORDER BY score DESC LIMIT $5;
  ```

- **Vector index:** start with **no ANN index**. An exact scan filtered by owner is fast and has perfect recall at personal scale, and it's one less index to build and maintain. Add **HNSW** (declared in the Drizzle schema, [ADR-0006](0006-drizzle-orm.md)) (`vector_cosine_ops`) when measurements justify it; pgvector's iterative index scans keep filtered queries accurate.
- **Degradation:** if no embedding provider is configured, or a memory isn't embedded yet, hybrid search falls back to keyword-only results without erroring.

## Alternatives considered

| Option | Why not |
|---|---|
| **Meilisearch / Typesense / Elasticsearch** | Excellent search, but another service to run and keep in sync, which contradicts ADR-0001. |
| **Vector-only search** | Misses exact terms and identifiers, and can't work without an AI provider (phase 1). |
| **Score blending (`α·bm25 + β·cosine`)** | The two scores are on incomparable scales and need tuning. RRF is simpler and robust. |
| **Computing `to_tsvector` at query time** (as some ORM full-text helpers do) | No weighted, indexed column, so it's slower and gives less control over ranking. |

## Consequences

- Phase 1 search is good with zero AI cost.
- The upgrade to hybrid search is additive: a new table plus a new query, with no data migration of `memories`.
- Search quality must be measured, not guessed. A small fixture set of queries and expected results is part of the test suite, and later of the Guide evals.
