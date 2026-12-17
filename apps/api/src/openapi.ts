// Writes the OpenAPI document to the path given as the first argument, without
// starting the server or touching the database. packages/contracts generates the
// typed web client from it. CI (not set up yet) will fail if the committed copy drifts.
import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { createApp, createOpenApiDocument } from './app.factory.js';

const out = process.argv[2];
if (!out) throw new Error('Usage: node dist/openapi.js <output.json>');

// The pool connects lazily and no query runs here, so a placeholder URL is enough.
process.env.DATABASE_URL ??= 'postgres://openapi@localhost:5432/unused';

const app = await createApp({ logger: false });
writeFileSync(out, `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);
await app.close();
console.log(`OpenAPI document written to ${out}`);
