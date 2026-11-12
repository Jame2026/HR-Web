# Task 10 — Missions module

Task 10 covers missions only. Mission routes, controller, and service now live in `server/modules/missions/`; the module entry point supplies `/missions` to the central router. The standalone task management feature and `/tasks` API have been removed. The old mission paths remain compatibility re-exports. The shared mission validator remains at its existing path because attendance working-outside also consumes it.

Mission handling continues to use shared auth/access control and Prisma access. Employee projection, attendance integration, and notifications remain in their existing owners. The generic task page, API, and role module are removed. Mission and outside-work records still use the existing data model internally, so no database schema or migration was removed.

Verification:

- Client and server TypeScript checks passed after the feature removal.
- Focused mission and employee-relations HTTP tests passed: 2 suites, 22 tests.
- Database-backed server E2E now passes 71/71 checks; mission and working-outside checks passed. The leave rounding assertion now selects a non-annual leave type, matching the service's scheduled-day calculation for annual leave.
- Active client imports and server mounts for the standalone `/tasks` feature were removed.

Full browser E2E was not run. The database E2E exercises mission and working-outside CRUD, but board summaries, attachments, and every permission mutation remain unverified against the populated `.env` database.

Rollback by restoring the old central router imports and implementation files from the pre-refactor revision, after reviewing subsequent changes. No database rollback is needed.
