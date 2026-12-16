# Open questions

Decisions not yet made. Each one names what it blocks. When a question is resolved, move the answer into the relevant doc or ADR and delete it here.

| # | Question | Blocks | Current default |
|---|---|---|---|
| Q-01 | Can a memory belong to **several rooms**, or does it have one primary room plus tags? | Data model, graph clustering | One primary room (nullable) plus tags |
| Q-02 | **Graph rendering:** 2D WebGL with depth effects, or 3D? | Explore (phase 2) | 2D with semantic zoom; 3D as a later extra |
| Q-03 | Which **languages** will memories be written in? | FTS config (`simple` vs a stemming language) | `simple` (language-neutral) |
| Q-04 | **Visual metaphor:** palace + sky, all cosmic, or warm library? | Design tokens, Explore look | Undecided |
| Q-06 | **Live demo:** deploy one, and how is AI cost limited (rate limits, cached demo answers, bring-your-own-key)? | Phase 3 config, deployment | No public demo until decided |
| Q-08 | Claude PR review in CI (needs an API key in repo secrets, set up by the owner)? | `.github/workflows` | Not set up |
| Q-09 | Embedding provider: local in-process, Ollama container, or paid API? | Phase 3 | Local first ([ADR-0004](adr/0004-replaceable-embedding-provider.md)) |
| Q-10 | Keep `memory_revisions` to show how thinking changes over time? | Timeline spec | Decide in phase 2 |

## Resolved

| # | Question | Answer |
|---|---|---|
| Q-05 | Reference images: whose work? | All AI-generated concept art. Three are kept in [design/inspiration](design/inspiration/README.md); the fourth ("Launchpad") is left out because it carries another product name. |
| Q-07 | Repository name | `mind-palace-ai` |
