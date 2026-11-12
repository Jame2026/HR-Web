# Task 14 file map

| Previous path | Module path / compatibility path |
| --- | --- |
| `server/routes/dashboard/dashboard.routes.ts` | `server/modules/dashboard-analytics/dashboard/routes/dashboard.routes.ts` (legacy re-export retained) |
| `server/routes/dashboard/analytics.routes.ts` | `server/modules/dashboard-analytics/analytics/routes/analytics.routes.ts` (legacy re-export retained) |
| `server/controllers/dashboard.controller.ts` | `server/modules/dashboard-analytics/dashboard/controllers/dashboard.controller.ts` (legacy re-export retained) |
| `server/controllers/analytics.controller.ts` | `server/modules/dashboard-analytics/analytics/controllers/analytics.controller.ts` (legacy re-export retained) |
| `server/services/dashboard.service.ts` | `server/modules/dashboard-analytics/dashboard/services/dashboard.service.ts` (legacy re-export retained) |
| `server/services/analytics.service.ts` | `server/modules/dashboard-analytics/analytics/services/analytics.service.ts` (legacy re-export retained) |

`server/modules/dashboard-analytics/routes/index.ts` exports both routers; `server/modules/dashboard-analytics/index.ts` exports the module route entrypoint. `server/routes/index.ts` imports these module routers and preserves the existing `/dashboard` then `/analytics` mount order and both API version mounts.

The route/controller/service implementation was relocated with relative imports updated to shared infrastructure. `server/scripts/test-e2e.ts` continues using the old analytics service path through the compatibility re-export.
