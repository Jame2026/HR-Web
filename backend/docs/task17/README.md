# Task 17: System Administration & Health

Moved settings, audit, recycle-bin, public, and health routes, controllers, services, and validators into separate subdomains under `server/modules/system/`. The module entrypoint exports the existing routers and public service interfaces. The central API router keeps its original mount order and paths; `app.ts` continues mounting the health router at the root for deployment probes. After confirming source callers use the module paths, removed the obsolete one-line legacy re-export shims. Runtime-wide boot logic, logging, Redis, SMTP, auth policy, and database configuration remain in their shared owners.

## Validation

- TypeScript: passed.
- Focused HTTP suite: passed, 29 tests across `/api` and `/api/v1`. Covers public unauthenticated info/contact routes; authenticated settings, audit, and recycle-bin routes; company-wide settings writes and secret masking; audit visibility; recycle-bin restore and purge behavior; non-module access denial; API health and readiness; and root health probes.
- Recycle-bin registry unit tests: passed, 7/7.
- Full E2E suite: passed, 71/71 checks, including root `/health` and `/health/ready` probes.
- Live SMTP/Redis configuration changes and database-backed recycle-bin edge cases beyond the representative announcement restore/purge flow remain unverified.

No schema or migration changes were made. Settings transactions, audit logging, soft deletion/restore/purge rules, public access, and health response logic were moved without intentional behavior changes. Rollback: revert the `app.ts` and central router imports and restore the prior route/controller/service/validator files from Git.
