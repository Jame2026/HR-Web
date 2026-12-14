# syntax=docker/dockerfile:1
#
# Targets:
#   checks    lint, type-check, module smoke tests   (CI: --target checks)
#   migrate   Prisma schema migrations               (compose: hrsystem-migrate)
#   api       backend                                (compose: hrsystem-api)
#   frontend  static UI server                       (compose: hrsystem-frontend)
#   runtime   backend + UI in one image              (CI: --target runtime)

ARG NODE_IMAGE=node:24.22.3-bookworm-slim

# --- base: Node + OpenSSL (Prisma) + resilient npm --------------------------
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

# --- dependencies: full workspace install -----------------------------------
FROM base AS dependencies

RUN --mount=type=cache,id=hrmsystem-npm,target=/root/.npm,sharing=locked \
    sh /usr/local/bin/docker-npm-ci.sh --include=optional --ignore-scripts \
    && npm rebuild rollup esbuild

COPY frontend frontend
COPY backend backend

# --- checks ----------------------------------------------------------------
FROM dependencies AS checks

COPY scripts/test-modules.mjs scripts/test-modules.mjs

RUN npm run prisma:generate --workspace=backend \
    && npm run lint \
    && npm run type \
    && npm run test:modules

# --- build: frontend -> /app/out, backend -> backend/dist + Prisma Client ---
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

# --- production-dependencies: backend runtime deps only ---------------------
FROM base AS production-dependencies

RUN --mount=type=cache,id=hrmsystem-npm,target=/root/.npm,sharing=locked \
    sh /usr/local/bin/docker-npm-ci.sh --include=optional --ignore-scripts --omit=dev \
       --workspace=backend --include-workspace-root --legacy-peer-deps

COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma

# --- migrate-dependencies: Prisma CLI + engines for schema migrations -------
FROM base AS migrate-dependencies

RUN --mount=type=cache,id=hrmsystem-npm,target=/root/.npm,sharing=locked \
    sh /usr/local/bin/docker-npm-ci.sh --include=optional --ignore-scripts \
       --workspace=backend --include-workspace-root --legacy-peer-deps \
    && npm rebuild @prisma/engines \
    && node ./node_modules/prisma/build/index.js --version

# --- runner: hardened base for final images (patched, no npm, non-root) -----
FROM ${NODE_IMAGE} AS runner

ENV NODE_ENV=production

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    && groupadd --system --gid 10001 appuser \
    && useradd --system --uid 10001 --gid appuser --create-home --home-dir /home/appuser appuser

# --- frontend --------------------------------------------------------------
FROM runner AS frontend

ENV PORT=3000

COPY docker/frontend-server.mjs ./server.mjs
COPY --from=build /app/out ./out

USER 10001
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "server.mjs"]

# --- migrate: one-shot Prisma schema migration runner -----------------------
FROM runner AS migrate

ENV CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1 \
    HOME=/tmp

COPY --from=migrate-dependencies --chown=appuser:appuser /app/node_modules ./node_modules
COPY --from=migrate-dependencies --chown=appuser:appuser /app/package.json ./package.json
COPY --chown=appuser:appuser docker/prisma-migrate.mjs ./prisma-migrate.mjs
COPY --chown=appuser:appuser backend/prisma ./backend/prisma

USER 10001

CMD ["node", "prisma-migrate.mjs"]

# --- api -------------------------------------------------------------------
FROM runner AS api

ENV PORT=4000

COPY --from=production-dependencies --chown=appuser:appuser /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=appuser:appuser /app/package.json ./package.json
COPY --from=build --chown=appuser:appuser /app/backend/dist ./backend/dist
COPY --from=build --chown=appuser:appuser /app/backend/prisma ./backend/prisma

USER 10001
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health/ready').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]

# --- runtime: api + UI in one image (used by CI) ----------------------------
FROM api AS runtime

ENV WEB_ROOT=/app/out

COPY --from=build --chown=appuser:appuser /app/out ./out
