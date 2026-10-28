# Docker Compose

For staging with its own Docker-hosted database and local Auth, Storage,
Realtime, and Functions, see [self-hosted staging](SELF_HOSTED_STAGING.md).
The standalone configuration below still supports an externally managed
Supabase-compatible API.

Compose runs three services: `web` serves the Vite build and proxies `/api/*`
and `/iclock/*` to `api`; `api` runs Express and Prisma; `redis` provides an
internal, disposable cache. PostgreSQL, authentication, storage, and Edge
Functions remain in your existing Supabase project. A plain PostgreSQL
container cannot replace the Supabase services this application uses.

## Configure and start

Install Docker Engine or Docker Desktop with Docker Compose v2 or newer.
Run all commands from the repository root.

```sh
cp .env.docker.docker.example .env.docker.docker
```

Edit `.env.docker` and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, and `DATABASE_URL` for the same Supabase project.
Use the pooled PostgreSQL connection string for `DATABASE_URL`, including
`?pgbouncer=true` when using transaction pooling. URL-encode special characters
in database passwords. The example intentionally contains no credentials.

```sh
docker compose --env-file .env.docker.docker config --quiet
docker compose --env-file .env.docker.docker up --build --detach --wait --wait-timeout 180
docker compose --env-file .env.docker.docker ps
curl --fail --max-time 10 http://localhost:3002/api/v1/health/ready
```

Open <http://localhost:3002>. Change `HTTP_PORT` and `FRONTEND_URL` together if
you need another port. Also configure the public origin and password-reset
redirect URLs in Supabase Auth.

Only the web port is published, bound to loopback by default. An existing
nginx reverse proxy on the host can continue forwarding to port 3002. Set
`HTTP_BIND_ADDRESS=0.0.0.0` deliberately when direct access from another host
or biometric terminal is needed. Configure TLS at your reverse proxy for
public deployments and point ADMS terminals at its `/iclock` endpoint.

## Configuration and build behavior

- Backend configuration now comes from environment variables instead of the
  Git branch. Supply environment settings when running outside Docker too.
- The request sanitizer supports Express 5's query getter; its HTTP regression
  test runs as part of the API image build.
- Only public browser settings are build arguments. The backend service key
  and database connection string are passed exclusively to the API at runtime.
- Changing public Supabase, Maps, Firebase, or storage settings requires
  rebuilding `web`. Server-only settings require recreating `api`.
- Images use Node 22 with pinned base-image digests, a non-root runtime user,
  read-only filesystems, resource boundaries, and bounded container logs.
- Bun installs from the existing `package-lock.json` with a frozen lockfile;
  build tools and development dependencies stay out of the runtime stages.
- API readiness checks PostgreSQL connectivity. The web health check reaches
  that same endpoint through the proxy; startup waits for healthy dependencies.
  This does not validate every Supabase service or business workflow.
- Redis is internal, has no published port, and does not persist cache data.
  An administrator-configured Redis URL in `system_settings` takes precedence
  over the Compose Redis URL under the existing application behavior.

Database migrations, seeding, and Supabase Edge Function deployment are
separate release steps. Compose startup does not run them. Apply reviewed,
compatible migrations to the intended project before releasing code that
requires them; never use `prisma migrate dev` against production.

## Operate and verify

```sh
docker compose --env-file .env.docker.docker logs --tail 100 api web redis
docker compose --env-file .env.docker.docker exec api id
docker compose --env-file .env.docker.docker exec redis redis-cli ping
docker compose --env-file .env.docker.docker exec web node deploy/docker-healthcheck.mjs
docker compose --env-file .env.docker.docker stop
```

Use a unique `IMAGE_TAG` for each release, for example the Git commit ID, and
retain the previous pair of web/API images. Before changing settings, keep
the matching previous environment file in your secret store.

Rollback: restore the prior environment settings, then run
`IMAGE_TAG=previous-tag docker compose --env-file .env.docker up --detach --no-build --wait`.
This rolls back application containers only; database changes must remain
backward compatible. Compose recreates containers during updates and does
not provide zero-downtime deployment or automatic rollback on its own.

