import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import { loadEnv } from '../config/env.js';
import { createPool } from './pool.js';

/** Injection token for the Drizzle database instance. */
export const DB = Symbol('DB');
const POOL = Symbol('PG_POOL');

export type Database = NodePgDatabase;

/**
 * Provides one connection pool and one Drizzle instance to the whole app.
 * Services don't use it directly: repositories do (docs/architecture/overview.md).
 * The pool connects lazily, on the first query.
 */
@Global()
@Module({
  providers: [
    {
      provide: POOL,
      useFactory: () => createPool(loadEnv().DATABASE_URL),
    },
    {
      provide: DB,
      inject: [POOL],
      useFactory: (pool: pg.Pool): Database => drizzle({ client: pool }),
    },
  ],
  exports: [DB],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
