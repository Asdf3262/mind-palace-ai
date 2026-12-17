import { describe, expect, it } from 'vitest';
import { getApiStatus } from './api-status';

const respond = (status: number, body: unknown) => () =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );

describe('getApiStatus', () => {
  it('is online when the API and database are up', async () => {
    const status = await getApiStatus('http://api', respond(200, { status: 'ok', database: 'up' }));
    expect(status).toBe('online');
  });

  it('is degraded when the API answers 503', async () => {
    const body = { status: 'degraded', database: 'down' };
    expect(await getApiStatus('http://api', respond(503, body))).toBe('degraded');
  });

  it('is offline when the API cannot be reached', async () => {
    const unreachable = () => Promise.reject(new TypeError('fetch failed'));
    expect(await getApiStatus('http://api', unreachable)).toBe('offline');
  });
});
