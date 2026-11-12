# Task 01 — Authentication & Access migration

Jest/Supertest follow-up: `npm --prefix server run test:auth` now passes 42 HTTP
integration tests against the real app with mocked Prisma persistence. A separate
`test:auth:e2e` command runs the same assertions with real PostgreSQL fixtures and
requires an explicitly configured isolated database. Its configuration guard was
checked; the database-backed tests remain unverified here. The backend type check
still reports the same 59 existing diagnostics. See
[the auth test instructions](../../modules/auth/tests/README.md).

Status: structural migration implemented; **not marked complete** because the build and required scratch-database behavioral checks remain unresolved. Task 02 has not been started. The existing `task.md` worktree edits and earlier `server/package.json` predev change were preserved.

## Preparation and Step 1 — Baseline and analysis

Baseline HEAD: `e759e5d76b2b22d6c0639d19594cad93888852c2`. Initial worktree changes were `server/package.json` and `task.md`. Initial `git diff --check` reported existing Markdown trailing whitespace in `task.md`. No commit, reset or stash was performed.

Before moving files, `.task01-baseline/sources.json` saved all 357 existing backend TypeScript/MJS source files and `.task01-baseline/worktree.patch` saved the pre-existing worktree diff. These local recovery artifacts contain source, not environment files. `baseline-inventory.json` records imports, exports, route declarations and Prisma calls per file. `baseline-routes.json` records ordered app/router registrations and OpenAPI contracts. `endpoints.json` expands 1,074 endpoint registrations (including repeated mounts), with full paths and inherited middleware. This is an ordered registration inventory, not 1,074 unique operations or proof of runtime response coverage.

Authentication routes are registered through `server/routes/index.ts` at `/auth`, under both `/api` and `/api/v1`. The auth router mounts admin-role routes at `/admin`, yielding `/api[/v1]/auth/admin/...`. There is no separate top-level admin-role mount in the central router.

Dependency chain: auth/admin-role routes → corresponding controllers → auth/admin-auth/admin-roles, token, OTP, password-reset and WebAuthn services → existing auth repository and direct Prisma operations. The auth repository reads employee identities and password-reset requests. Services retain queries against users, sessions, role assignments/definitions, employees, settings, OTPs, reset/auth tokens and WebAuthn records. Request validators and response envelopes remain in the captured sources/OpenAPI. Existing BigInt conversion and error handling are unchanged.

Shared facilities remain owned by their existing infrastructure: `config/database.ts` (Prisma singleton), configuration/logger, base controller/repository, rate limiting, errors, SMTP and Telegram adapters, cache, storage, biometric integration and scheduled jobs. Only the cross-feature authentication guard moves to `shared/middleware`. Auth services continue using the existing SMTP/Telegram adapters; no delivery or scheduling code is moved. Recycle-bin and test/fixture scripts consume auth service/policy exports. Static analysis of relative module specifiers found no baseline dependency cycles; this does not assess runtime database or external service dependencies.

## Step 2 — Module design

The pre-move table is [file-map.md](file-map.md). Auth owns `routes`, `controllers`, `services`, `validators`, `policies`, the existing `repositories` implementation and `tests`. No new repository abstraction, integration adapter, event bus, or empty directory was introduced. `modules/auth/index.ts` exposes route registration and the service/policy entry points used outside auth. Shared authentication remains outside the feature module.

## Step 3 — File relocation and imports

Seventeen files were relocated according to the map. Internal implementation imports, central registration, protected-route guard consumers, recycle-bin consumers, and fixture/smoke scripts now resolve to canonical files. Legacy implementation paths retain explicit value/type re-exports for compatibility; they instantiate no services. The role-policy test moved into the module without a legacy test wrapper, avoiding duplicate test execution.

`tsconfig.json` includes `modules` and `shared`. Module tests are excluded from the application compilation in both TypeScript configurations, preserving the existing separation of production code and tests. CLI smoke/route-inventory tools were added under `server/scripts`; focused authorization tests were added under `modules/auth/tests`.

## Steps 4–6 — Route, security and persistence preservation

Baseline and final route/OpenAPI captures are byte-for-byte identical. This includes both API mounts, root hardware/health mounts, router order, route handlers and middleware order, including overlapping prefixes. Validators, controller response shapes, status/error behavior, password hashing, lockout, JWT claims, session rotation/revocation, role policies, Prisma queries and transaction boundaries were preserved.

`scripts/task01-migration.mjs verify` compares every baseline source with its current canonical location: all 357 existing source files have identical statements apart from relative module specifiers and line endings. It also verifies route/OpenAPI capture equality and matches all TypeScript diagnostics after mapping relocated filenames. No schema, migration, credentials, device protocol, storage key, job schedule, frontend behavior or Supabase dependency was changed.

## Step 7 — Validation evidence

| Check | Baseline | After migration |
|---|---|---|
| Backend type check | 59 diagnostics | Same 59 diagnostics; no new diagnostics |
| Existing backend unit suite | 67 pass, 2 fail | Existing results unchanged; 3 new access-control tests pass (70 pass, 2 fail total) |
| Root lint script (frontend ESLint) | Pass | Not repeated: no frontend changes |
| Root module smoke script | 57 checks pass | Not repeated: no frontend changes |
| Ordered route/middleware and OpenAPI capture | Saved before move | Identical |
| Both-mount HTTP auth smoke | Pass | Pass |
| Backend build | Baseline type errors recorded; full build not run | Prisma generation blocked by Windows engine DLL rename lock; compiler-only result recorded separately |
| Focused source whitespace check | Existing `task.md` failures | Changed backend tracked files pass; existing `task.md` whitespace remains |

Real HTTP tests exercise both mounts using the supplied local account: valid login, current-user lookup, authorized admin role-list read, refresh rotation, old-refresh rejection, logout, revoked access/refresh rejection, invalid credentials, malformed login payload, invalid token and missing authentication on profile/admin endpoints. Test-issued refresh tokens are revoked in cleanup. These tests cause the ordinary login timestamp/session writes; they do not alter account passwords, role definitions/assignments, schema or configuration.

Focused controller tests use injected service doubles to verify staff rejection across role-management handlers, branch-admin reads and rejection of role-definition mutations, and global-admin reads. Existing role-grant tests cover branch scope and privilege escalation rules. These are not substitutes for the scratch-database role mutation tests.

The two existing unit failures are `candidate-openapi.test.ts` and `openapi-coverage.test.ts`, which read obsolete flat route filenames. The 59 TypeScript errors are existing Express parameter type incompatibilities, including two in the relocated admin-role controller. Those existing errors were preserved rather than changing request handling during a structural migration.

Not verified: scratch-database role-management mutations/permissions (`smoke-role-admin.ts` requires `SMOKE_DATABASE_URL` and explicit scratch-schema permission); DB integration suite (`LEAVE_TEST_DATABASE_URL` required); broad E2E suite that creates/deletes cross-domain data; actual password-reset/OTP email/Telegram delivery and passkey-device flows. `tests/integration/health.test.ts` is a placeholder, not meaningful integration evidence. No scratch database was provisioned or schema permission enabled. Task 00 and Task 01 are not represented as fully verified.

Logs and captures are stored beside this report. Smoke credentials are supplied through process environment variables, not stored in the test source. Route inventory imports only the app factory and does not start production background jobs.

## Step 8 — Result, remaining work and rollback

Only Task 01 implementation and the shared authentication dependency were migrated. Required checks still unresolved above keep its top-level checklist unchecked. Before calling it complete, resolve the build environment/type baseline and run the missing behavioral checks in an isolated database with suitable test accounts/integrations. No automatic continuation to Task 02.

Rollback is local and reviewable: compare current files against `.task01-baseline/sources.json`, restore only the relocated implementations and import consumers from that snapshot, and revert the two TypeScript configuration changes using baseline HEAD. Remove only the new Task 01 module/shared guard/tooling artifacts after checking for subsequent edits. Preserve the earlier package/task changes recorded in `worktree.patch`. Do not use a blanket `git reset` or apply the initial patch over later user changes. No database rollback migration is required.
