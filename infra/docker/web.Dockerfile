# syntax=docker/dockerfile:1
# Next.js web app, as a standalone server. Build context: repo root.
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
RUN pnpm turbo run build --filter=@mind-palace/web

FROM node:22.24.0-alpine AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
