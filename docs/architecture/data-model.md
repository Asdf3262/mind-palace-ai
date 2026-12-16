# Data model

> Status: **draft**. Names and fields will change as features are specified. This describes intent, not a final schema.
> Database: PostgreSQL + pgvector ([ADR-0001](../adr/0001-postgresql-with-pgvector.md)). Last updated: 2026-12-15.

## Vocabulary

| Product term | Entity | Meaning |
|---|---|---|
| Memory | `memories` | Anything saved: note, idea, article, bookmark, document, concept |
| Room | `rooms` | A subject or collection that groups memories |
| Connection | `links` | A typed, directed relationship between two memories |
| Suggestion | `suggestions` | Something the AI proposes, pending the user's decision |
| Chunk | `memory_chunks` | A passage of a memory, with its embedding (phase 3) |

## Entity relationships

```mermaid
erDiagram
    users ||--o{ rooms : owns
    users ||--o{ memories : owns
    users ||--o{ tags : owns
    rooms |o--o{ memories : "primary room"
    memories ||--o{ memory_tags : ""
    tags ||--o{ memory_tags : ""
    memories ||--o{ links : "source"
    memories ||--o{ links : "target"
    users ||--o{ suggestions : receives
    memories ||--o{ memory_chunks : "phase 3"
    users ||--o{ guide_conversations : "phase 3"
    guide_conversations ||--o{ guide_messages : ""
    guide_messages ||--o{ citations : ""
    citations }o--|| memories : cites
    users ||--o{ ai_processing_log : "phase 3"
    users ||--o{ shares : "phase 4"
```

## Phase 1: core

### `users`
| Column | Type | Notes |
|---|---|---|
| id | uuid (v7) | PK |
| email | citext, unique | Case-insensitive |
| password_hash | text | argon2id |
| display_name | text | |
| created_at / updated_at | timestamptz | |

Sessions and refresh tokens are specified with auth. Out of scope here.

### `rooms`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| owner_id | uuid | FK → users |
| name | text | Unique per owner |
| description | text? | |
| color / icon | text? | Visual identity in the graph (constellation colour) |
| ai_excluded | boolean | Nothing in this room is ever sent to external AI |
| archived_at | timestamptz? | |
| created_at / updated_at | timestamptz | |

### `memories`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| owner_id | uuid | FK → users, **indexed with every query pattern** |
| room_id | uuid? | Primary room (see open question Q-01) |
| kind | enum | `NOTE`, `IDEA`, `ARTICLE`, `BOOKMARK`, `DOCUMENT`, `CONCEPT` |
| title | text | |
| body | text | Markdown |
| summary | text? | Written by the user, or AI-suggested and then accepted |
| source_url | text? | Articles and bookmarks |
| source_meta | jsonb? | Site name, author, fetched_at, extraction info |
| tags_text | text | Denormalised tag names, feeds search (maintained on write) |
| ai_excluded | boolean | Per-memory opt-out |
| captured_at | timestamptz | When it entered the user's mind, which drives the Timeline. Defaults to created_at and is editable. |
| created_at / updated_at | timestamptz | |
| deleted_at | timestamptz? | Soft delete |
| search_vector | tsvector | **Generated, stored.** Drizzle `customType` + `generatedAlwaysAs`, GIN index ([ADR-0003](../adr/0003-search-strategy.md)) |

Indexes: `(owner_id, deleted_at, captured_at DESC)` for the library and Timeline, `(owner_id, room_id)`, GIN on `search_vector`, trigram GIN on `title`.

### `tags` and `memory_tags`
- `tags`: id, owner_id, name (unique per owner, citext).
- `memory_tags`: (memory_id, tag_id) PK, `provenance` (`USER` | `AI_ACCEPTED`), created_at.

### `links`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| owner_id | uuid | Denormalised for scoping |
| source_id / target_id | uuid | FK → memories, `CHECK (source_id <> target_id)` |
| type | enum | `RELATES_TO`, `BUILDS_ON`, `REQUIRES`, `EXTENDS`, `EXAMPLE_OF`, `SIMILAR_TO`, `CONTRADICTS` |
| note | text? | Why these are connected, in the user's words |
| provenance | enum | `USER` or `AI_ACCEPTED` ([ADR-0005](../adr/0005-ai-writes-are-suggestions.md)) |
| created_at | timestamptz | |

- Unique `(source_id, target_id, type)`.
- **Symmetric types** (`RELATES_TO`, `SIMILAR_TO`, `CONTRADICTS`) are stored in canonical order (`source_id < target_id`), so A–B and B–A can't both exist.
- Graph neighbourhoods use a depth-limited `WITH RECURSIVE` over this table (Drizzle `sql` template in `GraphRepository`, [ADR-0006](../adr/0006-drizzle-orm.md)).

## Phase 2: Explore and ingestion

No new core tables. Expected additions:
- `memories.source_meta` populated by URL ingestion.
- **Possibly** `memory_revisions` (memory_id, title, body, created_at), so the Timeline can show how thinking changed. Decide when the Timeline is specified.
- **Possibly** cached graph layout positions per user (`graph_layouts`), if client-side layout proves too slow or unstable between visits.

## Phase 3: AI

### `memory_chunks`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| memory_id | uuid | FK → memories, cascade delete |
| owner_id | uuid | Denormalised for filtered vector search |
| chunk_index | int | Unique with memory_id |
| content | text | The passage that was embedded, which is also what citations quote |
| content_hash | text | Skips re-embedding unchanged text |
| embedding | vector(N) | Drizzle `vector({ dimensions: N })`. N is fixed when the provider is chosen ([ADR-0004](../adr/0004-replaceable-embedding-provider.md)) |
| embedding_model | text | Queries only compare vectors from the active model |
| embedded_at | timestamptz | |

Starts **without** an ANN index (exact scan filtered by owner). HNSW is added when measured to be needed.

### `suggestions`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| owner_id | uuid | |
| kind | enum | `LINK`, `TAG`, `SUMMARY`, `ROOM` |
| status | enum | `PENDING`, `ACCEPTED`, `REJECTED`, `EXPIRED` |
| payload | jsonb | Kind-specific, validated by a zod schema per kind (for example `{sourceId, targetId, type}`) |
| rationale | text | The model's interpretation |
| evidence | jsonb | Cited memory and chunk ids, with quotes. Kept separate from rationale. |
| model | text | |
| fingerprint | text | Dedupe key, so a rejected suggestion isn't proposed again |
| created_at / decided_at | timestamptz | |

### `guide_conversations`, `guide_messages`, `citations`
- `guide_conversations`: id, owner_id, title, created_at.
- `guide_messages`: id, conversation_id, role (`USER` | `ASSISTANT`), content, `answer_kind` (`GROUNDED` | `PARTIAL` | `NOT_FOUND`), created_at.
- `citations`: message_id, memory_id, chunk_id?, quote, `role` (`EVIDENCE` | `CONTEXT`).

### `ai_processing_log`
id, owner_id, purpose (`EMBED`, `SUGGEST`, `GUIDE`, `SUMMARISE`), provider, model, memory_ids `uuid[]`, input_tokens, output_tokens, created_at. Shown to the user as "what was sent to AI".

## Phase 4: sharing

### `shares`
id, owner_id, target_type (`MEMORY` | `ROOM`), target_id, grantee_user_id? **or** token_hash? (link share), permission (`READ`), expires_at?, revoked_at?, created_at.
Access checks always go through one `AccessPolicy` service, never ad-hoc queries.

## Invariants (enforced, and tested)

1. Every user-owned row has `owner_id`, and every repository method requires it.
2. AI code paths cannot write to `memories`, `links` or `memory_tags` (ADR-0005).
3. `ai_excluded` content never appears in an external AI request or in `ai_processing_log.memory_ids`.
4. Hard-deleting a memory cascades to its chunks and links in one transaction. Citations keep the row with `memory_id` set to null and render as "source removed".
5. Vectors from different `embedding_model`s are never compared.
