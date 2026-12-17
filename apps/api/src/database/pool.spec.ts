import { createPool } from './pool.js';

describe('createPool', () => {
  it('handles idle-connection errors instead of crashing the process', async () => {
    const pool = createPool('postgres://u:p@127.0.0.1:1/db');
    expect(pool.listenerCount('error')).toBeGreaterThan(0);
    // Without a listener, emitting 'error' would throw here.
    expect(() =>
      pool.emit('error', Object.assign(new Error('terminating connection'), { code: '57P01' })),
    ).not.toThrow();
    await pool.end();
  });
});
