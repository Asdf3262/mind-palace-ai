---
name: adr
description: Record an architecture decision as a numbered ADR in docs/adr, keep the ADR index and cross-references consistent, and mark any superseded ADR. Use when a significant technical decision is made, changed or reversed.
argument-hint: '<decision title>'
---

# Record an architecture decision

Decision to record: $ARGUMENTS

## Steps

1. **Check for overlap.** Read `docs/adr/README.md`. If an accepted ADR already covers this, this is a _superseding_ ADR, not a parallel one.
2. **Number it:** the next free four-digit number in `docs/adr/`. File name: `NNNN-kebab-case-title.md`.
3. **Verify the facts** the decision rests on: library capabilities, versions, release status. Use current official docs and write the date the claim was true.
4. **Write the ADR** using the template below. Keep it short. The _why_ and the _rejected alternatives_ are the valuable parts.
5. **Status:** `Accepted` only if the owner has decided in this conversation; otherwise `Proposed`.
6. **If superseding** ADR-XXXX:
   - In the old ADR, set the status to `Superseded by [ADR-NNNN](NNNN-….md)` and add the note "Kept for history…". Don't delete or rewrite its body.
   - Grep `docs/` and `CLAUDE.md` for references to the old ADR and its key terms. Update each one so the docs read consistently.
7. **Update the index table** in `docs/adr/README.md`.
8. **Close the loop:** if this resolves an item in `docs/open-questions.md`, move it to the Resolved table.
9. Don't commit unless asked. Report the files you changed.

## Template

```markdown
# ADR-NNNN: <Title as a decision, e.g. "Drizzle ORM for schema, migrations and queries">

- **Status:** Proposed | Accepted
- **Date:** YYYY-MM-DD
- **Supersedes:** [ADR-XXXX](…) (omit if none)
- **Related:** [ADR-YYYY](…)

## Context

What forces are at play: requirements, constraints, facts (dated) and what triggered the decision.

## Decision

What we will do, specifically enough that code review can check it.

## Alternatives considered

| Option | Why not |
| ------ | ------- |

## Consequences

**Positive** / **Negative and risks**, each risk with its mitigation.

## Revisit when

Concrete, observable conditions that would reopen this decision.
```
