# syntax=docker/dockerfile:1
#
# Stages:
#   checks   -> lint, type-check and module smoke tests (CI: --target checks)
#   api      -> backend only
#   runtime  -> backend + built frontend (default, CI: --target runtime)

ARG NODE_IMAGE=node:24.22.3-bookworm-slim

# ---------------------------------------------------------------------------
# base: Node + OpenSSL (Prisma) + resilient npm settings
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS base

ENV NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=10000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=60000 \
    NPM_CONFIG_FETCH_TIMEOUT=300000 \
    NPM_CONFIG_MAXSOCKETS=5 \
    NPM_CONFIG_PREFER_OFFLINE=true \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY scripts/docker-npm-ci.sh /usr/local/bin/docker-npm-ci.sh
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json

# ---------------------------------------------------------------------------
# dependencies: full workspace install (dev + optional)
# ---------------------------------------------------------------------------
FROM base AS dependencies

RUN --mount=type=cache,id=hrmsystem-npm,target=/root/.npm,sharing=locked \
    sh /usr/local/bin/docker-npm-ci.sh --include=optional --ignore-scripts \
    && npm rebuild rollup esbuild

COPY frontend frontend
COPY backend backend

# ---------------------------------------------------------------------------
# checks: lint, types, module smoke tests
# ---------------------------------------------------------------------------
FROM dependencies AS checks

COPY scripts/test-modules.mjs scripts/test-modules.mjs

RUN npm run prisma:generate --workspace=backend \
    && npm run lint \
    && npm run type \
    && npm run test:modules

# ---------------------------------------------------------------------------
# build: frontend bundle (-> /app/out) and backend (-> backend/dist + Prisma Client)
# ---------------------------------------------------------------------------
FROM dependencies AS build

# NOSONAR: public, domain-restricted client config baked into the bundle, not secrets.
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_APP_URL=http://localhost:3002
ARG VITE_FIREBASE_API_KEY=
ARG VITE_FIREBASE_VAPID_KEY=
ARG VITE_GOOGLE_MAPS_API_KEY=
ARG VITE_S3_PUBLIC_URL=
ARG VITE_BOOTSTRAP_ADMIN_EMAILS=

# NOSONAR: same public client config as the ARGs above.
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_VAPID_KEY=$VITE_FIREBASE_VAPID_KEY \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_S3_PUBLIC_URL=$VITE_S3_PUBLIC_URL \
    VITE_BOOTSTRAP_ADMIN_EMAILS=$VITE_BOOTSTRAP_ADMIN_EMAILS

RUN npm run build --workspace=frontend \
    && npm run build --workspace=backend

# ---------------------------------------------------------------------------
# production-dependencies: backend runtime deps only
# ---------------------------------------------------------------------------
FROM base AS production-dependencies

RUN --mount=type=cache,id=hrmsystem-npm,target=/root/.npm,sharing=locked \
    sh /usr/local/bin/docker-npm-ci.sh --include=optional --ignore-scripts --omit=dev \
       --workspace=backend --include-workspace-root --legacy-peer-deps

COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma

# ---------------------------------------------------------------------------
# api: hardened backend-only image (non-root, no npm)
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS api

ENV NODE_ENV=production \
    PORT=4000 \
    DISABLE_EMBEDDED_REDIS=true

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    && groupadd --system --gid 10001 appuser \
    && useradd --system --uid 10001 --gid appuser --create-home --home-dir /home/appuser appuser

COPY --from=production-dependencies --chown=appuser:appuser /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=appuser:appuser /app/package.json ./package.json
COPY --from=build --chown=appuser:appuser /app/backend/dist ./backend/dist
COPY --from=build --chown=appuser:appuser /app/backend/prisma ./backend/prisma

USER 10001
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health/ready').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]

# ---------------------------------------------------------------------------
# runtime: api + static frontend served from WEB_ROOT
# ---------------------------------------------------------------------------
FROM api AS runtime

ENV WEB_ROOT=/app/out

COPY --from=build --chown=appuser:appuser /app/out ./out
