# Task 16: Reference Data & Tools

Reference data routes, controller, and service now live in `server/modules/reference-tools/reference/`; tools routes, controller, and service live in `server/modules/reference-tools/tools/`. The module entrypoint exports both routers and their services. The central router retains the original `/reference` then `/tools` mounts. Existing `/reference/managed-shifts` and leave settings subrouters remain owned by attendance and leave and are mounted in the same positions. Legacy route/controller/service paths remain as re-export shims.

## Validation

- TypeScript: passed.
- Focused HTTP tests: passed, 34 tests across `/api` and `/api/v1`; cover authenticated lookup/tool route registration, branch-filtered and sorted department lookup, tool branch data, and denial when a user lacks tool access.
- Full E2E: passed, 71/71 checks.
- Frontend UI lookup compatibility and database-backed tool assignment/revoke/status mutations were not covered by this structural refactor's tests; record as unverified.

No schema or migration changes were made. Existing reference cache keys, query logic, authorization middleware, validation, and handler order were relocated without intentional behavior changes. Rollback: restore the old controller/service/route files and revert the module imports; compatibility re-exports support gradual consumer migration.
