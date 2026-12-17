import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp, createOpenApiDocument } from '../src/app.factory.js';
import { DB } from '../src/database/database.module.js';

// Boots the real module graph over HTTP, with the database swapped for a stub.
// Tests against a real Postgres arrive with the first repositories (ADR-0003, ADR-0006).
describe('API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.DATABASE_URL ??= 'postgres://test@localhost:5432/unused';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB)
      .useValue({ execute: () => Promise.resolve({ rows: [] }) })
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const res = await request(server).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('documents /api/health in OpenAPI', () => {
    const doc = createOpenApiDocument(app);
    expect(doc.paths['/api/health']?.get).toBeDefined();
  });
});
