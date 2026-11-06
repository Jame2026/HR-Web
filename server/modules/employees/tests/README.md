# Employees HTTP tests

Additional real-database coverage: `npm --prefix server run test:e2e:reads` passes
32 auth/session and employee read tests using the supplied account and `.env`
database. Supply `E2E_LOGIN_EMAIL` and `E2E_LOGIN_PASSWORD` as process environment
variables. See [the live database report](../../../docs/task02/live-database-testing.md).

Employee-account permission checks are available with `npm --prefix server run
test:e2e:staff`, using `E2E_STAFF_LOGIN` and `E2E_STAFF_PASSWORD` from the process
environment. The supplied employee account returned HTTP 401 on both mounts.
Its 26 checks were blocked during login setup, not individually verified. A
read-only diagnostic found no matching active account/employee by direct phone,
normalized local/international phone, or synthetic phone email in the configured
database. Account details need confirmation before these checks can run.

```sh
# Employees only
npm --prefix server run test:employees

# Employees and auth together
npm --prefix server run test:http
```

The employee suite contains 60 Jest + Supertest tests under both `/api` and
`/api/v1`. The same suite passed against the legacy layout before Task 02's move
and against `modules/employees` afterward. The combined run passes all 102 HTTP
tests (60 employees, 42 auth).

The Express app factory, routers, validators, controllers, services, auth guard,
JWT signing, record permissions, projection policy and cache invalidation paths
are real. Only Prisma persistence is mocked. Tokens are created through the real
token service for fixture identities; authentication middleware is not bypassed.
Fixtures reset per test and HTTP cache timers are cleared. The suite reuses the
existing auth HTTP harness for environment isolation, app creation and interval
cleanup; no new production helper or database abstraction was introduced.

Coverage includes creation and duplicate codes, validation, read projections and
date formatting, pagination/search/directory filters, branch restrictions,
deleted-record handling, self-service edits, separate payroll permissions,
protected fields and manager validation, status/audit behavior, bulk soft-delete
and mixed-branch rejection, duplicate-result redaction, field settings and field
visibility, general settings, import batches, rate-item CRUD and authenticated
profile identity. The employee shift reader is tested at its existing
`/reference/managed-shifts/employee/:employeeId` mount.

The persistence double implements the query operations used by these tests. Its
transaction snapshots test application rollback orchestration, not PostgreSQL
transaction isolation, locking, constraints or actual rollback. PostgreSQL-backed
employee CRUD E2E remains **not verified** because test-write authorization and
database scope have not been confirmed.
Candidate-profile enrichment/synchronization, every nested HR relationship,
phone-duplicate raw SQL, all cache/Redis paths and concurrent mutations are not
fully covered by this suite. Existing scratch smoke scripts remain available
and retain their database-isolation guards; this suite does not reset, migrate
or mutate the development database.
