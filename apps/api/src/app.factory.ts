import { type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

/**
 * Global settings shared by the server, the OpenAPI export and the e2e tests.
 * Add pipes, filters or versioning here so the tests exercise the same app.
 */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  return app;
}

export async function createApp(options: { logger?: false } = {}): Promise<INestApplication> {
  return configureApp(await NestFactory.create(AppModule, options));
}

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Mind Palace API')
    .setDescription('Capture knowledge, connect it, explore it, ask about it.')
    .setVersion('0.0.0')
    .build();
  return SwaggerModule.createDocument(app, config);
}
