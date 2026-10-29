# HRMS Docker Compose Migration Handoff

## Working Context

- Branch: `docker-compose`
- Stack: PostgreSQL, Express, Caddy, Vite, Prisma, S3-compatible object storage
- Local frontend URL: `http://localhost:3002`
- Swagger UI: `http://localhost:3002/api-docs`
- API health: `http://localhost:3002/api/v1/health`
- Local demo credentials:
  - Email: `admin@hrmsystem.local`
  - Password: `Admin@2026`

## Compose Work Completed

- Added `compose.local.yaml` for PostgreSQL, API, web, Caddy, and object storage.
- Added `Dockerfile.dev` with pinned Node/Bun base images and non-root runtime user.
- Added `Dockerfile.object-store.local` for the local S3-compatible object store.
- Added `deploy/Caddyfile.local` for frontend/API routing.
- Added `.env.local.example` and `deploy/LOCAL.md`.
- Added Swagger UI at `/api-docs` and JSON at `/api-docs.json`.
- Fixed Compose bind-mount issues by mounting source directories without host dependency directories.
- API and web startup commands now use the dependency tree from the built image.

## Backend/API Work Completed

- Express authentication foundation and local session/token services.
- Prisma-backed reference APIs for branches, locations, departments, divisions, shifts, holidays, and settings.
- Employee directory and directory metadata APIs.
- Employee role, manager, and account-status lookup APIs.
- Consolidated company dashboard API.
- Notification API with polling-based frontend updates.
- Holiday CRUD and synchronization APIs.
- Telegram notification endpoint.
- Authorized object-storage endpoints:
  - `POST /storage/upload-url`
  - `POST /storage/download-url`
  - `POST /storage/delete`
- Attendance check-in/check-out and manual time-log APIs.
- Shift read, create, update, duplicate, delete, assignment, and copy-week APIs.
- Leave request list/apply/approve APIs.
- Leave type soft-disable API.
- Leave approval flow/group APIs.
- Leave approver user-resolution and reviewer-settings APIs.

## Frontend Migration Work Completed

- Employee directory reads moved to Express.
- Employee roles, account status, manager metadata, branches, locations, departments, and divisions moved to Express.
- Dashboard data moved from multiple Supabase queries to one Express endpoint.
- Dashboard and notification updates use polling instead of Supabase Realtime.
- S3/R2 upload and delete helpers use Express storage endpoints.
- Candidate CV uploads use the configured object store.
- Manual attendance time logs use Express.
- Shift reads and primary mutations use Express.
- Main leave-request reads use Express.
- Leave approval flow services use Express.

## Current Audit Status

- Approximately 142 client files still contain direct Supabase usage.
- Approximately 420 direct Supabase call occurrences remain.
- Remaining areas include payroll, recruitment/onboarding, employee/admin mutations, organization settings, attendance mutations/reports, and compatibility fallbacks.

## Known Compose Troubleshooting

If a service fails, inspect logs:

```bash
docker compose --env-file .env.local -f compose.local.yaml ps
docker compose --env-file .env.local -f compose.local.yaml logs --tail=100 api web caddy
```

Rebuild after Compose changes:

```bash
docker compose --env-file .env.local -f compose.local.yaml up --build --force-recreate -d
```

The web container previously failed because host `node_modules` hid image dependencies. Compose now mounts source files/directories without host dependency directories. The API previously failed because runtime Prisma generation wrote into a mounted dependency directory; runtime generation was removed.

## Next Worker Priorities

1. Confirm API and web remain healthy after the latest Compose mount changes.
2. Migrate leave approver compatibility fallbacks and remaining approval settings.
3. Migrate attendance mutations and reporting queries.
4. Migrate employee/admin mutations.
5. Migrate recruitment and onboarding.
6. Migrate payroll and organization/settings workflows.
7. Remove remaining legacy storage and Supabase RPC/Edge Function fallbacks.
8. Re-run the direct-call audit until no browser Supabase data/RPC/storage calls remain.
9. Perform Step 6 service removal and Step 7 fresh-checkout verification.

## Migration Completion Criteria

- No browser Supabase data queries, RPC calls, or Edge Function calls.
- All uploads/downloads use authorized Express storage endpoints.
- Redis and Supabase can be stopped without breaking the application.
- Authentication, permissions, attendance, leave, employee, recruitment, payroll, and file workflows pass verification.
- Compose starts successfully from a fresh checkout using documented commands.
