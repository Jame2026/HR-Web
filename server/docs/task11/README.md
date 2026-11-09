# Task 11 — Meeting Rooms & Training

Meeting room booking and training scheduling/attendee handlers now belong to `server/modules/meetings-training/`. The old API mounts are retained through the module entry point, with the initial `/training/rooms` lookup mounted before meeting room routes and attendee/scheduling routes following them to preserve registration order.

## Verification

- `npm run type-check` passed.
- `npm run test:relations` passed: 1 suite, 20 tests.
- `npm run test:http -- --runTestsByPath modules/meetings-training/tests/meetings-training.http.test.mjs` passed: 1 suite, 20 tests. It verifies authenticated mounts under `/api` and `/api/v1`, conflict rejection, cancellation, attendee lookup, and the `/hr/meeting-rooms` alias against the in-memory test store.
- `npm run test:e2e` completed 70/71 checks. Meeting room-specific scenarios in that suite passed; one unrelated leave persistence check failed.
- PostgreSQL-specific advisory-lock and database integration behavior remain unverified. `smoke-package7-prerequisites.ts` requires an explicitly isolated empty scratch database (`SMOKE_DATABASE_URL` and `SMOKE_ALLOW_SCHEMA_CHANGES=1`); no scratch database is configured, and the script was not run against the application database.

No Prisma schema, migrations or frontend files were changed. The previous controller and persistence service paths were moved into the module; the old route file remains a compatibility re-export.
