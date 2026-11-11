# Frontend Task 13 — Documents & Storage

## Migration

Moved the 35 files from `client/src/features/operations/documents/` to `client/src/features/documents/`, retaining the page, folder explorer, table/cards, document drawer, upload forms, hooks, exports and feature types. Added a narrow feature index exporting `DocumentsPage`.

Updated the lazy page import in `client/src/router/config.tsx`. The `/documents` URL, `documents` permission key, sidebar destination and route guard are unchanged. A repository search found no other frontend consumers of the old feature path.

The feature continues to use the authenticated Express APIs for `/documents` and `/document-folders`, plus the existing shared S3 uploader and `/storage` flow. No upload headers, signed URL behavior, permissions, API payloads or business logic changed. Generic upload/storage helpers and employee/candidate document components remain with their existing owners.

## Verification

- `npm run type-check` in `client` — passed.
- `npx eslint src/features/documents src/router/config.tsx --max-warnings=0` in `client` — passed.
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/task13-documents-migration.spec.ts` — passed. The `/documents` library route renders and the upload dialog opens using mocked Express API responses; the test does not submit an upload.
- Full frontend Playwright suite — 20 passed, including this module's route smoke test.
- Stale-import scan for `features/operations/documents` — no matches in `client` or `tests`.
- `npm run build` in `client` — passed with no Supabase environment variables.
- `npm run lint` in `client` — passed.

The Task 13 feature move and route-level browser verification are complete. Upload/download, preview, signed URL expiry, and unauthorized-access workflows were not exercised by this structural migration smoke test.
