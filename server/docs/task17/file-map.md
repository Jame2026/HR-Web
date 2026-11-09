# Task 17 file map

| Previous path | Module path / compatibility path |
| --- | --- |
| `server/routes/system/settings.routes.ts` | `server/modules/system/settings/routes/settings.routes.ts` (legacy re-export retained) |
| `server/routes/system/system-settings.routes.ts` | `server/modules/system/settings/routes/system-settings.routes.ts` (legacy re-export retained) |
| `server/controllers/system-settings.controller.ts` | `server/modules/system/settings/controllers/system-settings.controller.ts` (legacy re-export retained) |
| `server/controllers/infrastructure-settings.controller.ts` | `server/modules/system/settings/controllers/infrastructure-settings.controller.ts` (legacy re-export retained) |
| `server/services/system-settings.service.ts` | `server/modules/system/settings/services/system-settings.service.ts` (legacy re-export retained) |
| `server/services/infrastructure-settings.service.ts` | `server/modules/system/settings/services/infrastructure-settings.service.ts` (legacy re-export retained) |
| `server/validators/system-settings.validator.ts` | `server/modules/system/settings/validators/system-settings.validator.ts` (legacy re-export retained) |
| `server/routes/system/audit.routes.ts` | `server/modules/system/audit/routes/audit.routes.ts` (legacy re-export retained) |
| `server/controllers/audit.controller.ts` | `server/modules/system/audit/controllers/audit.controller.ts` (legacy re-export retained) |
| `server/services/audit.service.ts` | `server/modules/system/audit/services/audit.service.ts` (legacy re-export retained) |
| `server/routes/system/recycle-bin.routes.ts` | `server/modules/system/recycle-bin/routes/recycle-bin.routes.ts` (legacy re-export retained) |
| `server/controllers/recycle-bin.controller.ts` | `server/modules/system/recycle-bin/controllers/recycle-bin.controller.ts` (legacy re-export retained) |
| `server/services/recycle-bin.service.ts` | `server/modules/system/recycle-bin/services/recycle-bin.service.ts` (legacy re-export retained) |
| `server/services/recycle-bin-registry.ts` | `server/modules/system/recycle-bin/services/recycle-bin-registry.ts` (legacy re-export retained) |
| `server/routes/system/public.routes.ts` | `server/modules/system/public/routes/public.routes.ts` (legacy re-export retained) |
| `server/controllers/public.controller.ts` | `server/modules/system/public/controllers/public.controller.ts` (legacy re-export retained) |
| `server/services/public.service.ts` | `server/modules/system/public/services/public.service.ts` (legacy re-export retained) |
| `server/validators/public.validator.ts` | `server/modules/system/public/validators/public.validator.ts` (legacy re-export retained) |
| `server/routes/health/health.routes.ts` | `server/modules/system/health/routes/health.routes.ts` (legacy re-export retained) |
| `server/controllers/health.controller.ts` | `server/modules/system/health/controllers/health.controller.ts` (legacy re-export retained) |

`server/modules/system/index.ts` exports the router entrypoint and system-facing service interfaces. `server/modules/system/routes/index.ts` exports the six routers. `server/routes/index.ts` keeps the existing API registrations; `server/app.ts` imports the same health router from the system module for its root probe mount.
