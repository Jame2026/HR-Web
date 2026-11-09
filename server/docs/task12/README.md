# Task 12 — Documents & Storage

Document metadata, folders, controllers, routes, validators and access guards now live under `server/modules/documents-storage/`. The S3 adapter lives under `server/shared/storage/`. The central router keeps the same `/storage`, `/document-folders` and `/documents` registrations; prior file paths remain compatibility re-exports for scripts and external imports.

## Verification

- `npm run type-check` passed after the move.
- Focused documents/storage HTTP suite passed: 18 tests across `/api` and `/api/v1`. It covers authentication, upload/download/delete route behavior, employee object ownership, and traversal rejection.
- Storage adapter unit tests passed: 4 tests for signed upload/download parameters, TTLs, stable object keys, internal deletion client, and the existing not-configured error.
- `node --import tsx --test tests/unit/runtime-api-examples.test.ts` passed: 4 tests, including the compatibility import for storage validators.
- Full `npm run test:e2e` completed 70/71 checks. Its document and folder CRUD, folder hierarchy protection, soft deletion and download tracking flows passed; the only failure was an unrelated leave persistence check.
- Live S3-compatible storage requests remain unverified. The configured environment has no object-storage endpoint, credentials, or `SMOKE_ALLOW_OBJECT_WRITE=1`; the destructive object-store smoke script was not run.

No object keys, database schema, migrations or frontend consumers were changed. Rollback by restoring the old central router imports and original implementation paths from the pre-refactor revision; no database rollback is needed.
