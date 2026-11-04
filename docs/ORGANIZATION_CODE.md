# Organization code

Start at `server/routes/organization.routes.ts`. It authenticates requests once
and mounts the routers below. Each router keeps its request schemas next to its
handlers so a developer can follow one operation in a single file.

| File under `server/routes/` | Responsibility |
| --- | --- |
| `organization/branches.routes.ts` | Branch directory and scoped summaries |
| `organization/positions.routes.ts` | Positions, import, and bulk deletion |
| `organization/departments.routes.ts` | Departments and parent validation |
| `organization/divisions.routes.ts` | Divisions |
| `organization/employee-types.routes.ts` | Employee types |
| `organization/employee-levels.routes.ts` | Employee levels |
| `organization/contract-types.routes.ts` | Contract types |
| `organization/unity-apps.routes.ts` | Unity directory, access grants, and revocation |
| `organization-work-sites.routes.ts` | Work-site reads and mutations |
| `organization-configuration.routes.ts` | Branch configuration and biometric commands |

`organization/shared.ts` holds the common company-wide permission check, UUID
parsing, reference-cache invalidation, and audit fields. Resource-specific rules
and database writes remain explicit in the handlers.

A reference-data mutation follows the same sequence: validate the request,
check access, write the record and audit in one transaction, invalidate caches,
then return the response. `asyncHandler` forwards rejected promises to the
existing error middleware. Unity access keeps its own transaction locks and
idempotency receipts; replay checks run after record and employee scope checks.

This refactor preserves the 24 method/path pairs previously declared directly
in the organization router, along with response shapes, permissions, audit
descriptions, soft-deletion behavior, and cache keys. No schema changes are
required. OpenAPI coverage includes every extracted router.

## Verification

Run the server checks in [CODE_VALIDATION.md](CODE_VALIDATION.md). For database
regression coverage, run each of these scripts against a separate, fresh scratch
database with `SMOKE_DATABASE_URL`, `SMOKE_ALLOW_SCHEMA_CHANGES=1`, and development
auth configuration supplied through the environment:

```sh
cd server
node --import tsx scripts/smoke-organization-divisions.ts
node --import tsx scripts/smoke-unity-access.ts
node --import tsx scripts/smoke-organization-branches.ts
node --import tsx scripts/smoke-organization-work-sites.ts
node --import tsx scripts/smoke-organization-configuration.ts
```

Each script creates its own prerequisite tables and refuses a database with
existing public tables. Drop each scratch database after its script finishes.
