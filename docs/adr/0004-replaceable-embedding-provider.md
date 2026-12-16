# ADR-0004: Replaceable embedding provider, introduced only in phase 3

- **Status:** Accepted (provider choice deferred to phase 3)
- **Date:** 2026-12-15
- **Related:** [ADR-0001](0001-postgresql-with-pgvector.md), [ADR-0003](0003-search-strategy.md)

## Context

Claude (the Anthropic API) generates text and doesn't produce embeddings, so semantic search needs a separate embedding model. Options range from free and local to paid APIs. The product owner wants no paid embedding service before it's needed, and wants the provider to be swappable.

## Decision

1. **No embeddings until phase 3.** Phases 1–2 have no `memory_chunks` table, no embedding code and no provider.
2. **A port in the `ai` module:**
   ```ts
   interface EmbeddingProvider {
     readonly model: string;       // e.g. "bge-m3", "voyage-…"; stored with every vector
     readonly dimensions: number;
     embed(texts: string[], purpose: 'document' | 'query'): Promise<number[][]>;
   }
   ```
   `purpose` exists because several models embed queries and documents differently.
3. **Every vector records its model.** Each `memory_chunks` row stores `embedding_model` and a `content_hash`. Queries filter on the active model, so vectors from two models are never compared.
4. **Switching provider is a background re-embed:** set the new active model, have a job re-embed chunks whose model differs, and let search fall back to keyword-only for chunks not yet migrated. If the new model's dimension differs, a migration changes the column type before the re-embed.
5. **Default order of preference, decided at the start of phase 3:**
   - **Local and free first**, either in-process (ONNX via transformers.js, in a worker) or an optional Ollama container behind a Compose profile, so it only runs when enabled.
   - **A paid API** (for example Voyage AI, which Anthropic recommends) only if local quality is measurably insufficient on our search fixtures.
6. **Preferred dimension: 1024** if candidates allow, since it's a common size across both local and hosted models. Confirm against the chosen models at phase 3.

## Consequences

- Zero embedding cost until phase 3, and possibly beyond.
- Changing providers is an operational task (a re-embed job), not a code rewrite.
- **Privacy:** a local provider means note content never leaves the server for search. Remote providers are logged in the AI audit log, like Claude calls.
- **Trade-off:** local models cost CPU and RAM on the host, and smaller ones retrieve somewhat worse. Hybrid search (ADR-0003) offsets much of that.
