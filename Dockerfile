# syntax=docker/dockerfile:1
FROM oven/bun:1.4.2-slim@sha256:cb3bbbb08e13a4a2ff400f24c7a2a1d5efa83f6ef8544d52d95a519631e2fc61 AS bun

FROM node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS manifests
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json

FROM manifests AS dependencies
# Bun consumes the existing npm v3 lockfile without rewriting it.
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

FROM dependencies AS api-build
COPY server ./server
RUN node node_modules/prisma/build/index.js generate --schema=server/prisma/schema.prisma \
    && node node_modules/typescript/bin/tsc -p server/tsconfig.build.json \
    && node --test server/tests/unit/sanitize.test.mjs

FROM api-build AS checks
COPY client ./client
COPY scripts/test-modules.mjs ./scripts/test-modules.mjs
RUN node scripts/test-modules.mjs
WORKDIR /app/client
RUN node ../node_modules/eslint/bin/eslint.js src --ext ts,tsx --report-unused-disable-directives --max-warnings 0
RUN node ../node_modules/typescript/bin/tsc --noEmit --project tsconfig.app.json

FROM dependencies AS web-build
ARG VITE_PUBLIC_SUPABASE_URL
ARG VITE_PUBLIC_SUPABASE_ANON_KEY
ARG VITE_APP_URL=http://localhost:3002
ARG VITE_GOOGLE_MAPS_API_KEY=
ARG VITE_FIREBASE_API_KEY=
ARG VITE_FIREBASE_VAPID_KEY=
ARG VITE_S3_PUBLIC_URL=
ARG VITE_R2_PUBLIC_URL=
ENV VITE_PUBLIC_SUPABASE_URL=$VITE_PUBLIC_SUPABASE_URL \
    VITE_PUBLIC_SUPABASE_ANON_KEY=$VITE_PUBLIC_SUPABASE_ANON_KEY \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_VAPID_KEY=$VITE_FIREBASE_VAPID_KEY \
    VITE_S3_PUBLIC_URL=$VITE_S3_PUBLIC_URL \
    VITE_R2_PUBLIC_URL=$VITE_R2_PUBLIC_URL \
    VITE_API_BASE_URL=/api/v1
COPY client ./client
WORKDIR /app/client
RUN node ../node_modules/vite/bin/vite.js build

FROM manifests AS production-dependencies
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --production --omit=peer --frozen-lockfile --ignore-scripts \
      --filter hrsystem-backend --filter hrsystem-monorepo \
    && mkdir -p server/node_modules

FROM base AS runtime
ENV NODE_ENV=production
RUN groupadd --gid 10001 appuser && useradd --uid 10001 --gid 10001 --no-create-home appuser
COPY --chown=10001:10001 deploy/docker-healthcheck.mjs ./deploy/docker-healthcheck.mjs
USER 10001:10001
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD ["node", "deploy/docker-healthcheck.mjs"]

FROM runtime AS api
ENV PORT=4000 DISABLE_EMBEDDED_REDIS=true
COPY --from=production-dependencies --chown=10001:10001 /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=10001:10001 /app/server/node_modules ./server/node_modules
COPY --from=api-build --chown=10001:10001 /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=api-build --chown=10001:10001 /app/server/dist ./server/dist
COPY --chown=10001:10001 package.json ./package.json
COPY --chown=10001:10001 server/package.json ./server/package.json
EXPOSE 4000
CMD ["node", "server/dist/server.js"]

FROM runtime AS web
ENV PORT=3000 BACKEND_HOST=api BACKEND_PORT=4000
COPY --from=dependencies --chown=10001:10001 /app/node_modules/dotenv ./node_modules/dotenv
COPY --from=web-build --chown=10001:10001 /app/out ./out
COPY --chown=10001:10001 serve.mjs ./serve.mjs
EXPOSE 3000
CMD ["node", "serve.mjs"]

