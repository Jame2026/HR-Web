# Task 13 — IT Management

IT ticketing, asset management, and management reporting are now owned by `server/modules/it-management/`. Central API mounts remain `/it/tickets`, `/it/assets`, and `/it/management-data`. Legacy route/controller/service files re-export the module instances for compatibility. Employee profile, analytics, and recycle-bin integrations continue querying IT-owned records through their existing responsibilities.

## Verification

- `npm run type-check` passed.
- Focused IT HTTP suite passed: 22 tests across `/api` and `/api/v1`, covering route authentication, ticket creation/status resolution/soft deletion, IT module authorization, and branch-scoped reporting.
- `npm run test:e2e` passed all 71/71 checks. IT asset assignment and create/update/delete/branch isolation passed.
- `npm run test:e2e:lifecycle` passed, including offboarding asset-clearance task completion.
- `git diff --check` found no whitespace errors in the refactor.

No Prisma schema, migrations, frontend APIs or cross-module record behavior changed. The full E2E's leave failure is tracked as unrelated. Rollback by restoring the old central imports and implementation files from the pre-refactor revision; no database rollback is required.
