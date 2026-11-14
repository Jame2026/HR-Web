FROM node:24.22.3-bookworm-slim AS dependencies

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /lib/apt/lists/*

COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json

RUN npm ci --include=optional --ignore-scripts \
    && npm rebuild @rollup/rollup-linux-arm64-gnu rollup esbuild

FROM dependencies AS checks

COPY frontend frontend
COPY backend backend
COPY scripts/test-modules.mjs scripts/test-modules.mjs

RUN npm run prisma:generate --workspace=backend \
    && npm run lint \
    && npm run type \
    && npm run test:modules

FROM dependencies AS build

# Copy root configuration and dependency files
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
COPY frontend frontend
COPY backend backend

ARG VITE_API_BASE_URL=/api/v1
ARG VITE_APP_URL=http://localhost:3002
# NOSONAR: public client config baked into the frontend bundle, not secrets (Firebase/Maps keys are restricted by domain, not by confidentiality).
ARG VITE_FIREBASE_API_KEY=
ARG VITE_FIREBASE_VAPID_KEY=
# NOSONAR: public client config baked into the frontend bundle, not secrets (Firebase/Maps keys are restricted by domain, not by confidentiality).
ARG VITE_GOOGLE_MAPS_API_KEY=
ARG VITE_S3_PUBLIC_URL=
ARG VITE_BOOTSTRAP_ADMIN_EMAILS=
# NOSONAR: these ENV values are the same public, domain-restricted client config set via ARG above, not secrets.
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_VAPID_KEY=$VITE_FIREBASE_VAPID_KEY \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_S3_PUBLIC_URL=$VITE_S3_PUBLIC_URL \
    VITE_BOOTSTRAP_ADMIN_EMAILS=$VITE_BOOTSTRAP_ADMIN_EMAILS

# Use --ignore-scripts to prevent redis-memory-server from trying to compile binaries via 'make'
RUN npm ci --include=optional --ignore-scripts \
    && npm rebuild @rollup/rollup-linux-arm64-gnu rollup esbuild \
    && npm run build --workspace=frontend \
    && npm run prisma:generate --workspace=backend \
    && npm run build --workspace=backend

FROM node:24.22.3-bookworm-slim AS production-dependencies

WORKDIR /app

COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json

RUN npm ci --include=optional --ignore-scripts --omit=dev --workspace=backend --include-workspace-root --legacy-peer-deps \
    && mkdir -p /runtime \
    && cp package.json /runtime/package.json \
    && cp -a node_modules /runtime/node_modules

COPY --from=build /app/node_modules/.prisma /runtime/node_modules/.prisma

FROM node:24.22.3-bookworm-slim AS api

ENV NODE_ENV=production \
    PORT=4000 \
    DISABLE_EMBEDDED_REDIS=true

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx \
    && groupadd --system --gid 10001 appuser \
    && useradd --system --uid 10001 --gid appuser --create-home --home-dir /home/appuser appuser

COPY --from=production-dependencies --chown=appuser:appuser /runtime/node_modules ./node_modules
COPY --from=production-dependencies --chown=appuser:appuser /runtime/package.json ./package.json
COPY --from=build --chown=appuser:appuser /app/backend/dist ./backend/dist
COPY --from=build --chown=appuser:appuser /app/backend/prisma ./backend/prisma

USER 10001
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health/ready').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]

FROM node:24.22.3-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=4000 \
    WEB_ROOT=/app/out \
    DISABLE_EMBEDDED_REDIS=true

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx \
    && groupadd --system --gid 10001 appuser \
    && useradd --system --uid 10001 --gid appuser --create-home --home-dir /home/appuser appuser

COPY --from=production-dependencies --chown=appuser:appuser /runtime/node_modules ./node_modules
COPY --from=production-dependencies --chown=appuser:appuser /runtime/package.json ./package.json
COPY --from=build --chown=appuser:appuser /app/backend/dist ./backend/dist
COPY --from=build --chown=appuser:appuser /app/backend/prisma ./backend/prisma
COPY --from=build --chown=appuser:appuser /app/out ./out

USER 10001
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health/ready').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]