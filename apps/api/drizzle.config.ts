import { defineConfig } from 'drizzle-kit';

// drizzle-kit runs outside Nest, so it loads the repo-root .env itself when one exists.
// Committed migrations in ./drizzle are immutable (CLAUDE.md, ADR-0006).
try {
  process.loadEnvFile('../../.env');
} catch {
  // no .env: rely on the environment (CI, Docker)
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  verbose: true, // print the SQL each migration will run
});
