import { createApiClient } from '@mind-palace/contracts';

export type ApiStatus = 'online' | 'degraded' | 'offline';

/**
 * Asks the API how it is. Server-side only: API_URL is the address the web server
 * uses to reach the API (in Docker, the `api` service), not the browser's.
 */
export async function getApiStatus(
  baseUrl = process.env.API_URL ?? 'http://localhost:3001',
  fetchImpl: typeof fetch = fetch,
): Promise<ApiStatus> {
  const client = createApiClient(baseUrl, { fetch: fetchImpl });
  try {
    const { data, response } = await client.GET('/api/health', {
      signal: AbortSignal.timeout(2000),
      cache: 'no-store',
    });
    if (data?.status === 'ok') return 'online';
    return response.status === 503 ? 'degraded' : 'offline';
  } catch {
    return 'offline';
  }
}
