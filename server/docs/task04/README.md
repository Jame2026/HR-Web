# Task 04 — Organization migration

The organization routers, controllers and data service were moved into `server/modules/organization/`; see [file-map.md](file-map.md). The central router imports the module entry point. Old paths re-export the same implementations for compatibility, and smoke-script imports were updated. Employee data, authentication, shared infrastructure and reference routes remain in their existing owners. Organization hierarchy, configuration and reference records retain their existing Prisma access and transaction code.

Validation: backend `type-check` passed; `test:http` passed 122 tests (these are not a complete organization-specific suite). Ordered application/router registrations, middleware names and OpenAPI captures before and after migration were identical, including both API mounts. No schema or intentional behavior changes were made.

Live PostgreSQL follow-up: 56 assertions passed, including authenticated branches, employee types, levels, contract types and department, division and position reference reads under both API mounts. Jest reported an open handle and did not exit on its own; the process was interrupted after reporting the results. The suite creates and revokes normal login sessions.

The supplied restricted account successfully authenticated and received 403 when attempting to delete a randomly generated department ID under each API mount (2 tests passed). This verifies one denial path; it does not establish branch boundaries or all permissions.

Further live checks passed under both API mounts: employee-level create, update, soft-delete and audit persistence; department parent linkage and rejection of self-parenting; and restricted-account branch directory access. Tests remove their uniquely named temporary records and corresponding test audit entries. These checks do not cover every organization entity or reporting workflow.

Additional live checks matched an employee's branch and department fields and report department filters to PostgreSQL under both mounts. With a temporary branch-scoped role, the supplied restricted account saw only its assigned branch and could not update a department under either mount. The original role was restored and the temporary role removed after each test. The mutation test used a nonexistent department ID and did not verify a mutation against an existing foreign-branch record. A schedule endpoint attempted during testing returned 404 because it is not registered in the current API.

Not verified: database-backed organization CRUD, hierarchy and employee lookups, restricted-user permissions and reporting workflows. Existing organization smoke scripts create tables and require an empty scratch database; they were not run against the configured database. The backend build remains blocked by the locked Prisma engine DLL. Task 04 remains unchecked until its required behavioral checks have acceptable evidence.

Rollback: restore the old implementations and affected imports from the pre-migration Git revision, after reviewing subsequent changes; remove the module and compatibility exports only after checking their consumers. No database migration was made.
