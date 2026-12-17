import { Logger } from '@nestjs/common';
import pg from 'pg';

const logger = new Logger('DatabasePool');

/**
 * The connection pool for the app. When Postgres drops an idle connection (restart,
 * failover, network blip), node-postgres emits 'error' on the pool. Unhandled, that
 * crashes the process. Handled, the pool discards the broken client and the next
 * query opens a new one, so the health check reports 503 until Postgres is back.
 */
export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 10 });
  pool.on('error', (err: Error & { code?: string }) => {
    // The message and code only: never the connection string.
    logger.warn(`Idle database connection lost (${err.code ?? 'no code'}): ${err.message}`);
  });
  return pool;
}
