# Local development with Docker Compose

This stack runs PostgreSQL, the Express API, the Vite development server,
Caddy, and a MinIO-compatible community object store on the `docker-compose`
branch. It does not run Redis. Caddy is available
only on `127.0.0.1:3002` by default; PostgreSQL is available on
`127.0.0.1:5433` for local database tools. The S3 API and object-store console
are available on loopback ports 9000 and 9001.

The current application still depends on Supabase Auth, direct browser queries,
Storage, and Edge Functions. The `SUPABASE_*` settings below are temporary while
those features move to Express and local object storage. An empty local
PostgreSQL database is not enough to run the current application; restore a
compatible development database before expecting the API readiness check to
pass. Do not point the local stack at a production Supabase project.

The object store uses the maintained [SILO community fork](https://github.com/pgsty/silo)
because the original `minio/minio` Community image is no longer distributed.
It keeps the MinIO-compatible S3 API and `MINIO_*` settings. Current file
uploads still call Supabase Edge Functions and S3/R2; migrating those calls is
a later application step. The one-shot `object-store-init` service creates the
local `hrmsystem-dev` bucket on first startup.

## Start

1. Copy `.env.local.example` to `.env.local` and set both local service passwords and temporary
   Supabase development project settings. Keep the password URL-safe because
   Compose inserts it into PostgreSQL connection URLs.
2. Validate and build from the repository root:

   ```sh
   docker compose --env-file .env.local -f compose.local.yaml config --quiet
   docker compose --env-file .env.local -f compose.local.yaml up --build --detach
   ```

3. Restore your compatible development database into the local `db` service.
   Apply pending Prisma migrations using the project's migration procedure. For an
   existing local database whose migration history is not managed by Prisma, the
   additive leave-approval configuration migration can be applied independently:

   ```sh
   docker compose --env-file .env.local -f compose.local.yaml exec -T db psql -v ON_ERROR_STOP=1 -U hrmsystem -d hrmsystem -f - < server/prisma/migrations/20261030010000_leave_approval_configuration/migration.sql
   ```

   This creates missing approval configuration tables and adds the
   `business_units` column if needed; it does not record Prisma migration history.
   Then verify:

   ```sh
   docker compose --env-file .env.local -f compose.local.yaml ps
   curl --fail http://localhost:3002/api/v1/health/ready
   curl --fail http://localhost:9000/minio/health/ready
   ```

Open `http://localhost:3002`. Source code is mounted into the API and Vite
containers, so edits reload without rebuilding the images. Caddy forwards
`/api/*`, `/health*`, and `/iclock/*` to Express; all other requests go to Vite.

Run `docker compose --env-file .env.local -f compose.local.yaml down` to stop the
stack while retaining the local database and dependency volumes. Rebuild the
development image after changing package manifests.
