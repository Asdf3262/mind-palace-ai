import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // A self-contained server bundle for the Docker image (infra/docker/web.Dockerfile).
  output: 'standalone',
  // The monorepo root (Next runs in apps/web), so the bundle includes workspace packages.
  outputFileTracingRoot: path.resolve(process.cwd(), '../..'),
  poweredByHeader: false,
};

export default config;
