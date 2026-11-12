# Task 14: Dashboard & Analytics

Dashboard and analytics routes, controllers, and services now live under `server/modules/dashboard-analytics/`. Central registration still mounts the same route groups in the same order, with legacy path re-exports retained for existing imports.

## Validation

- `npm run type`: passed.
- `npm run test:http -- --runTestsByPath modules/dashboard-analytics/tests/dashboard-analytics.http.test.mjs`: passed, 32 tests. Covers both `/api` and `/api/v1` authentication gates, dashboard fallback response shape, branch scoped report filtering, and invalid date ranges.
- `npm run test:e2e`: passed, 71/71 checks.
- Analytics report aggregation with live database data and before/after production response snapshots are not independently captured by this structural migration test and remain unverified. Existing E2E checks cover analytics headcount filtering.

No schema, query, or business rule changes were intended. Rollback can restore the prior files from version control and revert the central router imports; compatibility re-exports allow staged rollback of direct consumers.
