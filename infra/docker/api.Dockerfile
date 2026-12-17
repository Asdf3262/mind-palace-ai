# syntax=docker/dockerfile:1
# NestJS API. Build context: repo root.
FROM node:22.24.0-alpine AS base
# pnpm from npm, pinned: deterministic, and avoids Corepack's bundled signing keys
RUN npm install -g pnpm@12.29.0
WORKDIR /repo

FROM base AS build
# Dependencies first, so source changes don't invalidate this layer.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm turbo run build --filter=@mind-palace/api
# A pruned, production-only copy of the API and its dependencies. --legacy because
# workspace packages aren't injected; the API's only one (@mind-palace/config) is dev-only.
RUN pnpm --filter=@mind-palace/api deploy --legacy --prod /out

FROM node:22.24.0-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out .
USER node
EXPOSE 3001
# Apply pending migrations, then start (src/database/migrate.ts).
CMD ["sh", "-c", "node dist/database/migrate.js && node dist/main.js"]
