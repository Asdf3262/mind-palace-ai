import 'reflect-metadata';
import { SwaggerModule } from '@nestjs/swagger';
import { createApp, createOpenApiDocument } from './app.factory.js';
import { loadEnv } from './config/env.js';

// Local development: read the repo-root .env (the API runs from apps/api). In Docker
// and CI the environment is set directly and no file exists.
if (process.env.NODE_ENV !== 'production') {
  try {
    process.loadEnvFile('../../.env');
  } catch {
    // no .env: use the environment as is
  }
}

const env = loadEnv();
const app = await createApp();
if (env.NODE_ENV !== 'production') {
  SwaggerModule.setup('api/docs', app, createOpenApiDocument(app));
}
await app.listen(env.API_PORT);
