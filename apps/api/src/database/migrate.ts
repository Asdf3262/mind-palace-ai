// Applies pending migrations from ./drizzle, then exits. Used by the production
// container before the API starts (drizzle-kit is a dev dependency there).
// Locally, `pnpm db:migrate` runs drizzle-kit instead.
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { loadEnv } from '../config/env.js';

const pool = new pg.Pool({ connectionString: loadEnv().DATABASE_URL, max: 1 });
try {
  await migrate(drizzle({ client: pool }), {
    migrationsFolder: path.resolve(import.meta.dirname, '../../drizzle'),
  });
  console.log('Migrations applied.');
} finally {
  await pool.end();
}
