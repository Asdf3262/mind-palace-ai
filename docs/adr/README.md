# Architecture Decision Records

Short records of significant decisions: context, decision, alternatives, consequences.
New ADRs are numbered sequentially. To change an accepted decision, write a new ADR that supersedes it, rather than editing history.

| # | Title | Status |
|---|---|---|
| [0001](0001-postgresql-with-pgvector.md) | PostgreSQL with pgvector as the single primary database | Accepted |
| [0002](0002-prisma-with-typed-raw-sql.md) | Prisma as the ORM, with typed raw SQL for search and vectors | Superseded by 0006 |
| [0003](0003-search-strategy.md) | Search, keyword first, hybrid when the Guide arrives | Accepted |
| [0004](0004-replaceable-embedding-provider.md) | Replaceable embedding provider, introduced only in phase 3 | Accepted (provider deferred) |
| [0005](0005-ai-writes-are-suggestions.md) | AI writes are suggestions; provenance on every connection | Accepted |
| [0006](0006-drizzle-orm.md) | Drizzle ORM for schema, migrations and queries | Accepted (version corrected 2026-12-16) |
| [0007](0007-toolchain.md) | Toolchain for the monorepo scaffold | Accepted |
