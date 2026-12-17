import createClient, { type Client } from 'openapi-fetch';
import type { components, paths } from './schema.js';

export type { components, paths };
export type HealthDto = components['schemas']['HealthDto'];
export type ApiClient = Client<paths>;

/**
 * A typed client for the Mind Palace API. Paths, parameters and responses are
 * checked against the OpenAPI document generated from the NestJS controllers.
 */
export function createApiClient(baseUrl: string, init: { fetch?: typeof fetch } = {}): ApiClient {
  return createClient<paths>({ baseUrl, ...init });
}
