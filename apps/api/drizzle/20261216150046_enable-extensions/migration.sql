-- Custom SQL migration file, put your code below! --
-- Extensions the schema relies on (ADR-0001). Drizzle doesn't create extensions itself.
-- vector:  embeddings and similarity search, from phase 3 (ADR-0003, ADR-0004)
-- pg_trgm: trigram index on memory titles for fuzzy matching, from phase 1 (data-model.md)
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
