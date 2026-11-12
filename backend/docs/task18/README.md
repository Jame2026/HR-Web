# Task 18: Final Cross-Module Integration Gate

## Evidence recorded

- The Express app mounts the same `routes` router at `/api/v1` and `/api`, so both entrypoints share route registration and order. Current central order keeps `/notifications/telegram` before `/notifications`, `/settings/system` before `/settings`, and the existing root `/health` mount for deployment probes.
- Current OpenAPI documentation lists 326 paths and 482 documented operations. This is a documentation inventory, not a complete Express registration inventory.
- Workspace TypeScript: passed. Backend build (`npm run build`, including Prisma generate): passed.
- HTTP Jest suites: 17 suites, 334 tests passed. Auth: 42 passed; employee: 60 passed; relations: 20 passed.
- Node unit tests: 66 passed. Module smoke: 57 checks passed. Swagger app smoke passed.
- Main E2E: 71/71 passed. Recruitment E2E passed (1 check). Lifecycle E2E exited successfully.
- Focused Task 17 HTTP tests: 29 passed; recycle-bin registry unit suite: 7 passed.
- Frontend lint: passed after removing the unnecessary `mode` dependency from `client/src/features/operations/missions/shared/hooks/useTaskCheckInOutMutation.ts`; the derived `isCheckIn` value remains in the callback dependencies.

## Unverified / blocked

- Task 00 is still unchecked in `task.md`; no pre-migration route manifest was saved. Therefore the current route inventory cannot be compared to a historical baseline, and a full route-by-route parity claim is not verified. Existing focused tests exercise representative paths on both API prefixes.
- `npm run test:auth:e2e` did not run: it requires `TEST_DATABASE_URL` and `AUTH_E2E_ALLOW_TEST_WRITES=1`. The leave transaction integration suite requires `LEAVE_TEST_DATABASE_URL`. Guarded scratch-database smoke scripts were not run.
- Lifecycle E2E verifies candidate-to-onboarding/employee and offboarding asset-clearance paths. The main E2E verifies terminal handshake/polling, health, attendance, leave, document operations and other API flows. Live Telegram delivery, schedule-driven job execution, storage authorization against a configured object store, and the full employee-to-attendance-to-leave/payroll chain remain unverified in this environment.
- Some tests validate role and soft-delete behavior, but the full cross-module permission, audit, timezone, financial precision and idempotency matrix has not been rerun against a dedicated integration database.
- Removed the obsolete Task 17 legacy re-export shims after confirming application/test source imports target `server/modules/system/`. One-line compatibility shims for other module migrations remain; their caller usage still needs review before removal. Tasks 01–03 remain unchecked.

## Rollback

All module moves are reversible through Git. Each migrated feature retains compatibility re-exports; central router and `app.ts` imports can be reverted to the prior route paths. No schema or database migrations were changed during these module refactors.

**Gate status: incomplete.** Lint now passes, but Task 00 has no captured pre-migration route baseline, guarded database suites cannot run without their dedicated database variables, and Tasks 01–03 remain unchecked. The Task 18 checklist must stay open until the remaining parity and integration evidence is available.
