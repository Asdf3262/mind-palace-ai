---
name: spec
description: Turn a feature idea into a reviewable spec in docs/specs before any code is written, covering user value, scope, UX, API and data changes, acceptance criteria, test plan and open questions. Use when starting a new feature or a substantial change to one.
argument-hint: '<feature idea>'
---

# Write a feature spec

Feature: $ARGUMENTS

## Steps

1. **Ground it:** read `docs/product/vision.md` (which product area this serves, and which principles apply), the relevant ADRs, `docs/architecture/data-model.md` and `docs/open-questions.md`.
2. **Check existing specs** in `docs/specs/` for overlap. Extend one rather than duplicating it.
3. **Ask before writing** if the user's goal or scope is unclear. One round of focused questions beats a wrong spec.
4. **Write** `docs/specs/NNN-kebab-title.md`, numbered with the next free three-digit number, using the template below. Create `docs/specs/README.md` with an index table if it doesn't exist, and add a row.
5. **Keep it implementable.** Acceptance criteria must be testable. Name the API endpoints, tables and columns involved, using data-model names.
6. **Flag decisions.** If the spec needs a new architectural decision, list it under "Decisions needed" and suggest `/adr`. Don't decide it inside the spec.
7. Don't write code and don't commit unless asked. Summarise the spec and its open questions for the owner.

## Template

```markdown
# Spec NNN: <Feature name>

- **Status:** Draft | Approved | Implemented
- **Product area:** Explore | Memories | Rooms | Guide | Insights | Timeline | Platform
- **Phase:** 1–4 (see architecture overview)

## Why

The user problem, in the vision's words. What gets better when this exists.

## Scope

**In:** …
**Out (and why):** …

## User experience

Main flow step by step; empty, loading and error states; how it fits the visual identity.

## API

Endpoints (method, path, request/response shape), auth, owner scoping.

## Data

New or changed tables and columns, indexes, migration notes. Invariants touched (ADR-0005 etc.).

## AI involvement (if any)

What is sent to which provider, `ai_excluded` handling, suggestion flow, how it degrades with no provider.

## Acceptance criteria

- [ ] Given … when … then …

## Test plan

Unit / integration (real Postgres) / e2e. Fixtures needed.

## Decisions needed

## Open questions
```
