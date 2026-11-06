# Task 02 — Employees migration

Database-backed follow-up: the supplied testing account now passes 32 real
PostgreSQL auth/session and employee read tests under both API mounts. Employee
CRUD E2E and the build baseline remain unresolved. See
[the live database test report](live-database-testing.md).

Status: structural implementation and available HTTP tests finished. **Task 02
remains unchecked** pending unresolved build/baseline errors and PostgreSQL-backed
behavioral verification. Task 03 was not started.

## Preparation and Step 1: analyze

The initial worktree contained the preceding Jest/Supertest setup changes.
Those changes were preserved. The baseline HEAD, whitespace check, and existing
test/type results are recorded beside this report. Before moving any file,
`.task02-baseline/sources.json` saved all 378 existing backend TypeScript/MJS
sources, `configs.json` saved the relevant configuration, and `worktree.patch`
saved the existing tracked diff. Untracked auth test sources are included in the
source snapshot; no environment file was copied.

`baseline-inventory.json` records imports, exports, route declarations and Prisma
operations. The central router mounts the employee router at `/employees`, and
the app mounts it under both `/api` and `/api/v1`. Nested field/rate/mutation
routers precede the main router's dynamic employee-ID routes. The shift reader
is registered through the attendance shift router under
`/reference/managed-shifts/employee/:employeeId` and keeps that location.

Route dependencies: employee routes → employee/profile/mutation/bulk-delete/
duplicate/settings/rate-item controllers → matching services → existing employee
repository or Prisma operations. The shift controller/service is an employee
read dependency of the reference/attendance router. Cross-feature consumers of
the employee projection include candidate, HR relations, organization, generic
record, tasks and training handlers. Their imports were updated, not their
behavior. Employee-relations and employment-contract implementation files remain
in their previous owning domains.

Shared Prisma, base controller/repository, authentication/module-access guards,
module-access policy, model metadata helpers, cache and integrations remain in
place. Profile services still read linked candidate records and existing HR
relations directly; no new interface or repository was inserted. Relative source
import cycle results are recorded in `dependency-cycles.json`.

## Step 2: design

The pre-move [file map](file-map.md) contains 27 files and their consumers.
Employees owns routes, controllers, services, the existing repository, validators,
the update policy, the projection mapper and focused tests. No unnecessary
profile/settings submodule, integration adapter or empty directory was added.
`modules/employees/index.ts` exposes the central routes and employee service,
projection and shift-reader entry points.

## Step 3: move and update imports

All mapped implementations were relocated. The central router uses the module
entry point; internal and external consumers resolve canonical implementation
paths. Explicit compatibility value/type exports remain at old implementation
paths for external callers. They instantiate no duplicate services. Two existing
policy/projection tests moved into the module without test wrappers, avoiding
duplicate execution. Existing TypeScript include/exclude rules from Task 01
already support the new module and exclude module tests from production builds.

Jest employee/combined configs and `test:employees` / `test:http` commands were
added. No new dependencies were required beyond the preceding Jest setup.

## Steps 4–6: preserve contracts, security and data behavior

Before/after ordered route/middleware and OpenAPI JSON captures are identical.
This covers both mounts, nested router ordering and other modules' routes.
All 378 baseline sources retain identical executable statements after mapping
the moved files, apart from import specifiers and line endings. The checker is
`node scripts/task02-migration.mjs verify`.

Employee identifiers, status rules, Prisma selections/includes, transaction
boundaries, projections, soft deletes, permission checks, duplicate checks,
salary restrictions, audit behavior and error/response handling remain unchanged.
No schema, migration, configuration secret, scheduler, frontend behavior or
external integration contract was changed. The test suite uses mocked persistence
and did not create/update/delete development PostgreSQL data.

## Step 7: validation

| Check | Baseline | After move |
|---|---|---|
| Employee Jest/Supertest HTTP suite | 60 pass | 60 pass |
| Auth Jest/Supertest suite | 42 pass | 42 pass; combined HTTP result 102 pass |
| Existing Node unit tests | 70 pass, 2 fail | Same results after moving the employee tests |
| Backend type check | 59 diagnostics | Same 59, with moved filenames normalized |
| Ordered routes/middleware and OpenAPI | Captured | Identical |
| Existing source statements | Saved before move | Identical except imports/line endings |
| Source whitespace check | Pass with existing CRLF convention | Pass with `core.whitespace=cr-at-eol` |

Detailed logs are stored alongside this report. The build compiler was checked
separately with `tsc -p server/tsconfig.build.json --noEmit`; application type
errors remain unresolved. Full Prisma generation/build was not repeated because
the schema did not change and the known compiler baseline already fails.

The two pre-existing unit failures read obsolete flat candidate/health route
paths (`candidate-openapi.test.ts` and `openapi-coverage.test.ts`). The 59 existing
TypeScript errors involve Express route parameter types, including two in the
relocated employee rate-item controller. No application type error was fixed or
suppressed as part of this structural migration. Jest transpiles TypeScript and
does not substitute for successful application type checking.

The HTTP tests cover the requested CRUD, profile/field updates, search/pagination,
bulk operations and permission paths against the saved baseline. Persistence is
mocked: actual PostgreSQL locking, raw SQL, constraints, concurrency and database
transactions remain **not verified**. No isolated test database was available.
Scratch database smoke scripts were preserved with updated imports and were not
run against development data. Broader candidate/HR relationships and integration
side effects remain limited to source/route parity evidence. Frontend lint and
frontend E2E were not repeated because frontend code is unchanged.

See [the employee test instructions](../../modules/employees/tests/README.md) for
coverage and limits. Existing Task 01 validation gaps remain recorded there.

## Step 8: result and rollback

Only Task 02's module and its consumers were changed. Its top-level checklist
entry stays unchecked until outstanding required checks have acceptable evidence.
No Task 03 implementation was performed.

For rollback, compare later edits before restoring mapped files and their import
consumers from `.task02-baseline/sources.json`. Restore only Task 02's additions to
package scripts/configs using `configs.json`; preserve the preceding Jest setup
and auth tests. Remove the new employee module and Task 02 test/tool artifacts
only after checking for subsequent changes. `worktree.patch` documents the
pre-existing tracked changes; do not blanket-reset the worktree or blindly apply
that patch over later work. No database rollback migration is necessary.
