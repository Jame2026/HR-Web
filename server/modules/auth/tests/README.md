# Authentication HTTP tests — Jest + Supertest

Run from the repository root:

```sh
npm --prefix server run test:auth
```

This runs 42 HTTP tests against the real `createApp()` application, routes,
middleware, controllers, services, bcrypt verification and JWT/session logic.
Only the Prisma persistence boundary is replaced by an in-memory fixture. No
development database or running server is needed. These are HTTP integration
tests, not proof of PostgreSQL behavior. Existing `node:test` suites are separate
and are not collected by Jest.

The shared contract runs under both `/api` and `/api/v1` and covers:

- Validation errors, wrong/unknown credentials, invalid bearer/refresh tokens.
- Protected routes rejecting missing authentication.
- Login, current-user lookup, refresh rotation, obsolete refresh rejection,
  logout and revoked-token rejection.
- Staff rejection from role-management resources; branch-admin restrictions;
  branch/global-admin reads.
- Credential lockout after five invalid attempts.

Real authorization and rate-limit middleware stay enabled. Test requests use
distinct synthetic forwarded IPs where necessary to keep network flood limits
separate from credential lockout. Login-created refresh tokens are revoked after
each test. Test harnesses own and clear the existing middleware maintenance
intervals, so Jest exits without `--forceExit` or production timer changes.

## PostgreSQL E2E

The same 42 HTTP assertions can run with real Prisma queries:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://test_user:password@localhost:5432/hr_test'
$env:AUTH_E2E_ALLOW_TEST_WRITES = '1'
npm --prefix server run test:auth:e2e
```

Use an isolated database already provisioned with this repository's schema.
The database name must contain a separate `test` segment, such as `hr_test`.
The command fails before importing the application if these settings are
missing. It never falls back to the development `DATABASE_URL`, creates a
database, runs migrations, resets tables or sends integration messages.

The E2E suite creates three uniquely named accounts/roles and one branch, tests
the real authentication and authorization flow, then removes only those fixture
IDs and their sessions/assignments. It also attempts cleanup after partial setup
failure. It uses generated test passwords/JWT secrets; existing account
credentials are unnecessary. A forcefully terminated process may leave fixture
rows in that isolated database.

Status for the initial setup: all 42 persistence-mocked HTTP tests passed.
PostgreSQL E2E was **not verified**: no test database URL was configured and the
local Docker database engine was unavailable. Its missing-configuration guard
was exercised and rejects execution as intended. Task 01's completion status
remains unchanged.

The diagnostic run with `--detectOpenHandles` also passed all 42 tests and exited
normally. On this Windows runner it reported a dependency stdio `PIPEWRAP` from
Supertest/Superagent's `debug` import; no forced exit was added.

Jest runs in ESM mode with `ts-jest` transpiling TypeScript. Production type
checking remains `npm --prefix server run type-check`; transpilation does not
claim to validate the existing TypeScript errors.

References: [Jest ESM](https://jestjs.io/docs/ecmascript-modules),
[Supertest](https://github.com/forwardemail/supertest).
