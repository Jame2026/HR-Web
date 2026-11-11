# Frontend Task 11 — Working Outside Migration

## Scope and ownership

The 34 files formerly under `client/src/features/operations/working-outside/` now live under `client/src/features/working-outside/`, retaining their internal paths. The feature owns the list and creation pages, request form, table/detail UI, service, check-in/out modal, GPS/media hooks, helpers and types.

The geofence attendance integration remains in `client/src/components/geofence/`. Self-Service keeps its own outside-work display and API queries. Both external callers now use the narrow `features/working-outside` export for `syncMultiDayOutsideWorkAttendance`; feature-owned types are exported from the same index. No geofence primitives or Self-Service screens were moved or duplicated.

## Routes and contracts

Router imports now point to the new feature directory. The route paths remain `/working-outside`, `/working-outside/create`, and `/working-outside/request`, and all keep the existing `working-outside` module permission. Sidebar group/order, menu IDs and active-flow handling were not changed. Existing `/working-outside` API methods, payloads, geolocation logic, media handling and mission record types remain unchanged. The router diff contains only the two page import path changes.

## Verification

- `npm --prefix client run type-check` — passed.
- `npm --prefix client run lint` — passed.
- `npm run build:client` — passed. Existing PostCSS `from` and large-chunk warnings remain.
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/missions.spec.ts` — 8 passed on desktop and mobile. This covers Working Outside list/create/request route rendering, employee denial on mission-protected routes, and mocked browser GPS denial blocking an outside-work check-out without sending the check-out request.
- `git diff --check` — passed (line-ending notices only).

## Remaining verification

The following Task 11 scenarios have not been exercised: outside-work request submission and approval end to end, repeated location exit/re-entry behavior, and real device/browser GPS compatibility. The browser tests use mocked API responses and geolocation; no real outside-work API mutation was sent. The tracker leaves the functional-verification and final-completion boxes unchecked until these workflows are covered.

No commit was created. Existing unrelated Task 10 working-tree changes were preserved.

## Follow-up local smoke verification (2026-11-11)

- Local frontend `http://127.0.0.1:3000` responded with HTTP 200.
- Local API `http://127.0.0.1:4000/health` and `/health/ready` both responded with HTTP 200; the backend reported healthy and ready.
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/missions.spec.ts` — 8 passed (desktop and mobile). These tests mock API responses and browser geolocation; they do not submit a real Working Outside request or exercise approval.
- No database mutation was made. Request submission/approval, repeated location exit/re-entry, and real device/browser GPS compatibility remain unverified; Task 11 is not complete.
