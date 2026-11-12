# Task 08 — Employee lifecycle module

Onboarding routes, controllers, and services now live in `server/modules/employee-lifecycle/`. The module entry point exports both onboarding and offboarding routers, and `server/routes/index.ts` imports that entry point while preserving the existing `/onboarding` and `/offboarding` mounts. The prior source paths remain compatibility exports. See [file-map.md](./file-map.md).

The onboarding-start transaction, candidate hire handoff, employee status changes, request/document/checklist creation, and existing generic offboarding request/task handlers were moved without schema or migration changes. Shared auth, module-access policies, record router, employee records, storage access, and cache remain in their current shared or owning layers.

Verification:

- Server TypeScript check passed.
- Onboarding start unit suite passed (5 tests), including candidate handoff mapping and template/task selection.
- Module smoke suite passed (57 checks).
- Focused OpenAPI coverage passed for all explicitly documented onboarding/offboarding operations.
- `npm run test:e2e:lifecycle` passed against the configured database: candidate hire created an onboarding employee, 17 documents and 17 checklist tasks; checklist completion and its audit event succeeded; offboarding request status update and asset-clearance task completion succeeded. The test uses UUID-based fixtures and removes created rows, audit entries, and its temporary session.

The checklist access module remains `onboarding-checklist`; only its audit category maps to the schema-supported `onboarding` value. This keeps authorization unchanged and prevents the production audit constraint from silently dropping checklist events. The existing offboarding API has no separate approval endpoint: its request status is edited through the existing scoped record route. E2E verified that current status-update behavior, but there is no distinct approval workflow to test or migrate.

Rollback by repointing `server/routes/index.ts` to the old router import, restoring the implementation files at their old paths, and removing `server/modules/employee-lifecycle/`. No database rollback is required.
