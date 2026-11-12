# Task 03 — Employee Relations

Follow-up: backend `type-check` and the build TypeScript compiler now pass after
adding compile-time types for named Express route parameters. These assertions
do not change runtime behavior. The full build still fails during Prisma
generation because Windows cannot replace the currently locked engine DLL. The
real-database read suite now passes 42 tests, including authenticated HR movement,
complaint, meeting-room and booking reads under both mounts. Meeting-room writes
and database-backed HR mutations remain unverified. The unit suite reports 74
passes and two pre-existing stale-route failures; all 122 mocked HTTP tests pass.
Details: `type-followup.txt`, `build-followup.txt`, `build-compiler-followup.txt`,
`live-read-followup.txt`, `http-followup.txt`, and `unit-followup.txt`.

The user authorized moving on without an isolated PostgreSQL test database. Tasks 01 and 02 retain their documented unverified database-write checks. Task 03 is structurally migrated; its database-backed write workflows and the existing backend build errors remain unverified, so its checklist entry remains unchecked.

## Baseline and scope

Before moving files, the worktree status and whitespace were checked; the existing deleted `.dockerignore`, `Dockerfile`, and `compose.yaml` were preserved. `.task03-baseline/sources.json` holds the 411 backend source files present at the baseline; `worktree.patch` preserves the tracked changes. Route and API captures, dependency inventory, type results, and the [file map](file-map.md) are saved in this directory.

The `/hr` router contains movement, exit, training, disciplinary, performance and complaint routes. It mounts training-room routes before its own routes. It uses the shared generic record routers, auth and module-access guards, Prisma, and the employee projection; those stay in their existing locations. Employee identity reads in the relations service remain the existing narrow Prisma selections; no new interface or changed query was introduced. Training rooms remain owned outside this module.

## Migration

Moved the employee-relations router, controller and service into `server/modules/employee-relations/`. The module index exposes the router to central registration. Updated internal and smoke-script imports; explicit old-path re-exports retain compatibility without duplicate service instances. No database schema, authorization, business logic, transaction, route order or scheduling changes were made.

## Validation

- Before/after ordered application/router registrations and OpenAPI captures are identical under `/api` and `/api/v1`, including `/hr/meeting-rooms` order.
- All 411 baseline source files have identical executable statements apart from import paths and line endings; static relative import cycle counts remain zero.
- 20 new Jest + Supertest checks passed before migration, covering authentication, complaint scope and mutation permissions, movement settings, audit-history scope, validation, and unauthenticated meeting-room access.
- After migration, `npm --prefix server run test:http` passed all 122 tests across auth, employees and employee relations. Relations tests mock persistence and selected service calls; they do not prove PostgreSQL transaction or audit behavior.
- Backend type check has the same 59 existing errors as baseline. No new diagnostics were introduced.
- PostgreSQL-backed HR CRUD, role-scope integration, audit history and authenticated meeting-room workflows were not verified. Existing scratch database scripts were not run against the configured database; no test fixtures were inserted there. Existing Task 01 and 02 limitations remain.

## Rollback

Review subsequent edits, then restore the three moved files and updated consumers from `.task03-baseline/sources.json`; remove only the Task 03 module and its added tests/configuration after checking for later work. The saved worktree patch documents pre-existing changes. Preserve the user's deleted deployment files and avoid a blanket reset. No database migration was performed.
