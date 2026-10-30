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
- Leave approver resolution and HR reviewer settings use Express without browser Supabase/RPC fallbacks.

## Current Audit Status

- Work is split between Codex and Claude by folder; see `docs/MIGRATION_WORK_SPLIT.md` before starting a slice.

- The browser approval screen (`useLeaveApprovalDecision`) already calls `GET /leaves/:id/decision-state` and `POST /leaves/:id/decision`. The legacy `PATCH /leaves/:id/approve` endpoint returns 503. Leave approvals fail in any environment where `20261030020000_leave_decision_history` has not been applied, so apply that migration before deploying this client. It has not been applied to the local Compose database, which still lacks `employees` and `leave_requests`.
- `server/scripts/smoke-leave-decisions.ts` (15 checks) and `server/scripts/smoke-attendance-records.ts` (20 checks) pass against empty scratch databases with stub tables (2026-10-30). The leave smoke covers only `Employee` step types; supervisor, department-head and role steps are untested end to end.
- The new server-side policy selector is not connected to decisions: unlike the existing browser logic, it matches all configured employee dimensions and requires a unique highest-priority group. Treat this as proposed behavior until validated against actual approval configuration and permissions.
- The leave decision history migration depends on existing `employees` and `leave_requests` tables; it has not been applied to the empty local database.
- The migration and its idempotency, action, and foreign-key constraints were checked using isolated PostgreSQL with minimal prerequisite tables. The checks in `server/tests/integration/leave-decision-history.sql` roll back their data; they do not test the decision API or the full HR schema.
- `recordLeaveDecision` implements row locking, immutable policy snapshots, self-approval prevention, stage checks, idempotency and decision history. Its isolated PostgreSQL integration tests cover concurrency, rejection and legacy endorsements. The decision endpoint resolves explicit employees, reporting supervisors, uniquely matched department heads, and role-based approvers (one unambiguous role, same-branch active employees, at most 100). HR-reviewer decision semantics and any other step type remain unsupported and fail closed; full-schema authorization and compatibility tests are required.
- Approval policies are also stored in browser localStorage; move policy evaluation server-side before migrating decisions. Group and unit-flow edits now update local storage only after the database save succeeds.
- The additive migration `20261030010000_leave_approval_configuration` creates missing approval tables and preserves business-unit settings. It was applied directly to the local Compose database, without modifying Prisma migration history; see `deploy/LOCAL.md`.
- The existing flow/group mutation endpoints require a global administrator. Verify role and branch permissions when implementing the server-side policy.

- Approximately 132 client files still contain direct Supabase usage.
- Approximately 381 direct Supabase call occurrences remain.
- Employee directory, change-status and recruitment organization selectors now use Express reference endpoints for their migrated reads.
- Job description templates use `/recruitment/jd-templates`. Any signed-in user may list templates and save one from the hiring request form; editing and deleting require `is_admin`, `*` or the `hire` module. Templates referenced by hiring requests return 409 on delete. `server/scripts/smoke-recruitment-templates.ts` passes 15 checks.
- The remaining recruitment tables (candidates, interviews, job postings, hiring requests, approvals, offers, contracts) have Supabase RLS policies that allow every authenticated user to read and write. Do not copy that into Express; decide which roles may view candidate personal data first.
- Manual attendance records and time logs have server-side employee and branch checks; isolated tests cover staff denial and cross-branch denial. Reconcile these restrictions with real role configurations before deployment.
- Overtime listing now uses `GET /attendance/overtime` with server-side scope, and the overtime screen polls instead of subscribing to Supabase Realtime. Overtime create, status updates, and deletion still use Supabase.
- Remaining areas include payroll, recruitment/onboarding, employee/admin mutations, organization settings, attendance mutations/reports, and compatibility fallbacks.

## Known Compose Troubleshooting

### Latest verified state (2026-10-30)

- `Dockerfile.dev` copies the Prisma schema and runs `prisma generate` during image build, so the runtime query engine is present.
- Compose mounts complete `client` and `server` source directories while masking host `node_modules`, avoiding Windows file-mount and dependency-overlay failures.
- `.env.local` includes the development object-store access key required by Compose interpolation.
- PostgreSQL, API, web/Vite, Caddy, and the S3-compatible object store are healthy.
- Through Caddy, the frontend returns `200`, `/api/v1/health` is healthy, and `/api/v1/health/ready` reports the database connected.
- `/api-docs` redirects to the Swagger UI at `/api-docs/`.

If a service fails, inspect logs:

```bash
docker compose --env-file .env.local -f compose.local.yaml ps
docker compose --env-file .env.local -f compose.local.yaml logs --tail=100 api web caddy
```

Rebuild after Compose changes:

```bash
docker compose --env-file .env.local -f compose.local.yaml up --build --force-recreate -d
```

The web container previously failed because host `node_modules` hid image dependencies. Compose now masks host dependency directories. The API previously failed because the Prisma query engine was not generated in the image; generation now runs during the image build.

## Next Worker Priorities

1. Migrate leave approver compatibility fallbacks and remaining approval settings.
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
