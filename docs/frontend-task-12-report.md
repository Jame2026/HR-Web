# Frontend Task 12 — Training, Performance & Meeting Rooms

## Migration

Moved the 142 feature files into `client/src/features/training-performance-meetings/`, retaining each feature's internal structure:

- `employee-relations/training/` → `training-performance-meetings/training/` (48 files)
- `employee-relations/performance/` → `training-performance-meetings/performance/` (35 files)
- `operations/meeting-rooms/` → `training-performance-meetings/meetings/` (59 files)

Updated the three lazy page imports in `client/src/router/config.tsx`. Route paths, module permission IDs, route guards, sidebar and mobile navigation configuration are unchanged. Added a feature index exporting the three page entry points.

Training and Meeting Rooms already share room selectors and course booking metadata. Updated those imports to resolve inside the new feature boundary; no business logic, API calls, request payloads, caching, or backend code changed. Self-contained UI behavior and styles moved with their existing files.

## Verification

- `npm run type-check` in `client` — passed.
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/task12-feature-migration.spec.ts` — passed. Training, Performance, and Meeting Rooms render from their migrated route imports with mocked Express responses and no browser JavaScript errors; Supabase network requests are blocked by the test.
- `npx eslint src/features/training-performance-meetings src/router/config.tsx --max-warnings=0` in `client` — passed.
- Stale-import scan for the three previous feature paths — no matches under `client/src`.
- `npm run lint` in `client` — passed after adding the missing `myEmployee.department` hook dependency.
- `npm run build` in `client` — passed after removing the frontend's obsolete Supabase build-time requirement.
- Full frontend Playwright suite — 20 passed, including this module's route smoke test.
- No pre-existing dedicated frontend specs for these pages were found; the passing Task 12 route smoke spec was added at `tests/frontend/task12-feature-migration.spec.ts`.

## Review status

The feature move and route-level browser smoke verification are complete. The form, mutation, conflict-handling and permission workflows were not changed by this structural migration and were not exercised in the new smoke test.
