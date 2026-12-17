# ADR-0007: Toolchain for the monorepo scaffold

- **Status:** Accepted (2026-12-17)
- **Date:** 2026-12-16
- **Related:** [ADR-0001](0001-postgresql-with-pgvector.md), [ADR-0006](0006-drizzle-orm.md)

## Context

The stack itself was decided earlier (NestJS, Drizzle, PostgreSQL + pgvector, Next.js, Tailwind, Docker Compose, Nginx, pnpm + Turborepo). Scaffolding needed the next layer of choices: module format, TypeScript version, test runner, linter, how the web app gets typed API access, and supply-chain policy.

All versions below were checked against the npm registry and Docker Hub on 2026-12-16.
- **TypeScript:** `latest` is 7.0.2, the native compiler. typescript-eslint supports `<6.1`, and the Nest 12 schematics require TypeScript 6.
- **NestJS 12:** the packages are ESM-only. CommonJS apps still work through `require(esm)`. New projects default to ESM with Vitest, and generated projects use oxlint.
- **Release age:** pnpm 12 refuses packages younger than its minimum release age. On the first install it held back Nest 12.7.2, Next 16.5.2 and Turbo 2.11.16, all published within the previous day.

## Decision

| Concern | Choice | Notes |
|---|---|---|
| Node | 22 LTS, **≥ 22.22.3** | Nest's CLI dependencies need 22.22.3+. Docker images pin `node:22.24.0-alpine`. |
| Package manager | **pnpm 12.29.0** through Corepack, pinned in `packageManager` | Default supply-chain policy kept: minimum release age, explicit build approvals (`allowBuilds`), and agent-skill permissions, all recorded in `pnpm-workspace.yaml` |
| Dependency versions | Exact pins, and only releases older than pnpm's minimum age | No `minimumReleaseAgeExclude` entries. If a fix is urgent, add one exclusion with a comment. |
| TypeScript | **6.0.3** | 7.x when typescript-eslint and Nest support it |
| API module format | **ESM** (`"type": "module"`, `nodenext`) | Nest 12's recommended path for new projects; relative imports end in `.js` |
| Tests | **Vitest 5** everywhere; SWC (`unplugin-swc`) in the API for decorator metadata | One runner across the repo. Jest can load ESM-only Nest 12 only on Node 24.9+. |
| Lint and format | **ESLint 10** + typescript-eslint (type-aware) + `eslint-config-next`; **Prettier** | oxlint is Nest's new default and much faster, but lacks typed rules such as `no-floating-promises`. Revisit when it has them. |
| API contract | Nest **OpenAPI** document → **openapi-typescript** types → **openapi-fetch** client in `packages/contracts` | `openapi.json` and the generated types are committed. CI will regenerate them and fail on drift (overview.md). |
| Database image | **`pgvector/pgvector:1.0.0-pg18`** | PostgreSQL 18 (pg19 is weeks old); pgvector pinned exactly |
| Reverse proxy | **`nginx:1.30.9-alpine`** | Stable branch |
| Agent skills from dependencies | **Denied** (drizzle-kit asked to install one) | The repo's Claude skills are curated and reviewed. Third-party agent instructions are a supply-chain surface. |

## Alternatives considered

| Option | Why not |
|---|---|
| CommonJS API with Jest (Nest's CJS default) | Works, but Jest needs Node 24.9+ for ESM-only Nest packages, and new Nest projects default to ESM. Starting on CJS means migrating later. |
| TypeScript 7 | Released, but the linting and Nest tooling don't support it yet. |
| oxlint instead of ESLint | Faster, but loses the type-aware rules that catch real async bugs |
| tRPC or a hand-written client | tRPC couples web to the API's runtime; a hand-written client drifts. OpenAPI keeps the API framework-neutral and documented. |
| Excluding fresh releases from the release-age policy | The policy exists to give the ecosystem time to catch compromised releases. Pinning a day-older version costs nothing. |

## Consequences

**Positive:**
- One test runner across the repo.
- Typed end-to-end calls from web to API.
- Dependency risk is visible: approvals and denials live in a reviewed file.
- Fresh releases are kept out by default.

**Negative and risks:**
- **ESM friction** (`.js` import suffixes, some CJS-only libraries). *Mitigation:* Node's `require(esm)` support, and checking ESM support when adding libraries.
- **Peer-range warnings:** `openapi-typescript` declares TypeScript 5, and `eslint-config-next`'s plugins declare ESLint ≤ 9. *Mitigation:* generation, lint and build pass on these versions. Re-check on each upgrade.
- **Local Node 22.12 is below 22.22.3:** the Nest CLI's dependencies warn. Build and tests passed on 22.12 at scaffold time. Upgrading is recommended.

## Revisit when

- typescript-eslint and Nest support TypeScript 7.
- oxlint ships type-aware rules comparable to `no-floating-promises`.
- Drizzle 1.0 is stable (ADR-0006).
- Node 24 becomes the oldest supported LTS.
