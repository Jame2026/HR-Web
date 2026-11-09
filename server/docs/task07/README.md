# Task 07 — Recruitment module refactor

## Outcome

Recruitment is now owned by `server/modules/recruitment/`. Candidate, job, hiring-request, offer, employment-contract, hire-data, and recruitment-template routes/controllers/services are colocated with their validators. The central router loads the module through `server/modules/recruitment/index.ts`.

The old route, controller, service, and validator paths remain thin re-export shims so existing internal consumers are compatible during the larger modularization effort. The complete old-to-new inventory is in [file-map.md](./file-map.md).

## API and behavior parity

- The existing `/recruitment` route tree remains mounted beneath both `/api` and `/api/v1`.
- Route methods, order, URLs, middleware chains, validation, response envelopes, and error handling were retained.
- Existing Prisma queries, transactions, candidate stage transitions, approvals, file references, offer/contract behavior, and candidate-to-employee handoff remain in the moved implementations.
- Employment contracts are recruitment-owned because their implementation is candidate/offer-linked and their public mount is `/recruitment/contracts`.
- No Prisma schema or migration was changed.

Two verification defects surfaced and were corrected:

1. The authenticated hire-data response attempted to pass a Prisma `BigInt` directly to JSON serialization. Role IDs are now converted to exact decimal strings; the regression test covers a value above JavaScript's safe-integer limit.
2. `PATCH /recruitment/candidates/{id}/resume` was missing from the OpenAPI document. The operation is now documented with bearer authentication.

The recruitment-template scratch smoke setup was also aligned with the current shared auth schema by adding the required role name field to its disposable test table.

## Verification evidence

- Module boundary suite: 57 checks passed.
- Recruitment HTTP parity: all seven protected route families reject unauthenticated requests consistently under both API prefixes; the complete HTTP suite passed 134 tests.
- Authenticated live read smoke: candidates, jobs, hiring requests, offers, contracts, hire data, and JD templates returned successful envelopes under both `/api` and `/api/v1` (14 requests). Its temporary session was removed.
- Recruitment-template disposable-database smoke: 15 checks passed for authentication, validation, create/list/update/delete authorization, duplicates, and in-use protection; the disposable database was removed.
- Recruitment OpenAPI/authentication audit: passed for every operation in all six route files.
- Candidate-to-onboarding handoff unit coverage: 5 checks passed, including candidate data conversion, existing employee values, documents, and selected templates/tasks.
- Hire-data large-role-ID regression: passed.
- Full client/server TypeScript check: passed.
- Client lint: passed with zero warnings.
- Server production TypeScript compile (`tsc -p server/tsconfig.build.json`): passed. The direct compiler was used because the normal build wrapper's Prisma engine replacement is locked by a running local process.
- Full HTTP suite: 7 suites and 134 tests passed.
- Module boundary suite: 57 checks passed.
- `git diff --check`: passed.

The candidate mutation smoke script was not run against a new disposable database because initializing the repository's full current Prisma schema on an empty PostgreSQL database fails on an existing auth-schema default expression (`cannot use column reference in DEFAULT expression`). This is outside recruitment and no schema change was made. Candidate mutation behavior remains covered by unchanged implementation-body comparison, route/OpenAPI checks, existing unit handoff coverage, and authenticated live route checks; the unavailable scratch initialization is recorded as unverified rather than represented as passed.

## Rollback

Repoint `server/routes/index.ts` to the legacy recruitment route import, restore the legacy files from the compatibility shims, and remove `server/modules/recruitment/`. Revert the two regression fixes independently if strict restoration of the pre-refactor defects is required. No database rollback is needed.
