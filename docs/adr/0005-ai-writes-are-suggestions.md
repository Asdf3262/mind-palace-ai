# ADR-0005: AI writes are suggestions; provenance on every connection

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The vision is explicit: AI-generated connections are initially suggestions, AI must distinguish evidence from interpretation, and it must never silently modify personal knowledge. This has to be enforced by the data model, not only by prompts.

## Decision

- AI output that would change knowledge (links, tags, summaries, room assignments) is written **only** to a `suggestions` table, with status `PENDING`.
- Accepting a suggestion creates the real record in one transaction and marks the suggestion `ACCEPTED`. Rejecting it marks it `REJECTED`, and the record is kept so the same suggestion isn't proposed again.
- `links` and `memory_tags` carry a `provenance` column: `USER` or `AI_ACCEPTED`. The graph can show where each connection came from.
- Every suggestion stores its **evidence** (the cited memories or chunks and quotes) separately from its **rationale** (the model's interpretation).
- Guide answers store structured citations to memories and chunks, so sources are clickable and auditable.
- Calls to external AI providers are written to `ai_processing_log`: purpose, provider, model, the ids of memories sent, and token counts. Memories or rooms flagged `ai_excluded` are never sent.
- **Enforcement:** the AI service layer has no write access to `memories`, `links` or `memory_tags` repositories. Only `suggestions` and the user-driven accept flow write there. Tests assert this boundary.

## Consequences

- Trust: nothing appears in the knowledge base without a user action.
- Pending suggestions render as distinct (for example dashed) edges in Explore, which makes discovery visible.
- The extra table and accept flow add some complexity, which is the intended cost of the principle.
