# Database-backed auth and employee read tests

Employee-account follow-up: login using the supplied phone account returned 401
under both API mounts. The staff suite's 26 tests were blocked at login setup.
Read-only mapping diagnostics found no active account or employee for that phone,
including normalized local/international phone formats and alternate synthetic
phone-email suffixes. See `live-staff-results.txt` and
`staff-account-diagnostic.json`. No password, account or employee data was changed.
These staff permission checks remain unverified; the 32 earlier admin-account
read/session checks below remain passed.

The testing account supplied in chat was used with the existing `server/.env`
database. Credentials are passed through process environment variables and are
not stored in the suite or result log.

```powershell
$env:E2E_LOGIN_EMAIL = '<testing account email>'
$env:E2E_LOGIN_PASSWORD = '<testing account password>'
npm --prefix server run test:e2e:reads
```

This explicitly selected Jest + Supertest suite uses real Prisma and PostgreSQL,
with no database mock. The shared app harness suppresses logging and cleans up
middleware intervals; authentication, authorization, validation and queries are
real. Production background jobs are not started.

Both mounts are covered: persisted login sessions, authenticated profile,
role-list access, employee pagination/detail/search, current employee identity,
field/settings/rate-item reads, unauthenticated rejection, malformed employee
input, protected-field rejection, invalid refresh, rotation, old-token rejection,
logout and revoked-token rejection. It sends no valid employee CRUD request.
The final suite uses `/employees/me` for identity because `/me/profile-data`
can synchronize candidate links. The initial run exercised that profile endpoint
before this was noticed, so absence of employee writes in that initial run was
not independently established.

Result: **32 tests passed**, exit code 0; see `live-database-results.txt`.
This adds real persistence evidence to the 102 mocked HTTP tests. It does not
verify employee CRUD, branch/staff identities, PostgreSQL mutation rollback or
concurrency.

Login updates the normal sign-in timestamp and creates ordinary auth sessions.
Cleanup revokes refresh tokens created by this suite, then disconnects Prisma.
The final suite does not seed/remove employee, role or branch fixtures. Employee
CRUD testing awaits authorization for dedicated test-record writes; the separate
isolated-fixture E2E command retains its test-database requirements.
