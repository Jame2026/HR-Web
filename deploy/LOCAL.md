# Running on a host with Docker services

The app runs directly on the host under Node. Docker runs only the stateful
services in `compose.yaml`, each bound to `127.0.0.1`:

| Service | Port | Image |
|---|---|---|
| PostgreSQL | 5433 | `postgres:17.6-alpine` |
| MinIO S3 API / console | 9000 / 9001 | `cgr.dev/chainguard/minio` (digest pinned) |
| Redis | 6379 | `redis:7.4-alpine` (digest pinned, cache only) |

One Node process serves the API, the ZKTeco `/iclock` endpoint and the built
client from `out/`, on `PORT` (3002 under PM2 or systemd). Use Node 24 and pnpm (`corepack enable`).

The app still depends on Supabase Auth, direct browser queries and Edge
Functions until the Express migration finishes, so `SUPABASE_*` remain required.
Do not point a local stack at a production Supabase project.

## Start the services

1. Copy `.env.local.example` to `.env.local`. Set the passwords, using URL-safe
   characters because they go into connection URLs.
2. Validate and start:

   ```sh
   docker compose --env-file .env.local config --quiet
   docker compose --env-file .env.local up --detach
   docker compose --env-file .env.local ps
   ```

3. Create the bucket named in `S3_BUCKET` in the console at
   `http://127.0.0.1:9001`. The MinIO image may not include `curl`, a shell or
   `mcli`, so Compose defines no MinIO health check or bucket setup.
4. Restore a compatible database into `db`, then apply pending migrations. An
   empty database is not enough to run the app.

Data lives in the `postgres-data` and `object-store-data` volumes. Back them up;
`docker compose down -v` deletes them.

## Run the app

Development, with Vite serving the client:

```sh
pnpm run dev
```

Production, from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm run build
pm2 start ecosystem.config.cjs
curl --fail http://127.0.0.1:3002/health/ready
```

`deploy/hrmsystem.service` is the systemd alternative to PM2. `deploy/Caddyfile` is
the front proxy; start it with `DOMAIN` set to your hostname.
