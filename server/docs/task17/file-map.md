# Task 17 file map

| Previous path | Module implementation |
| --- | --- |
| `server/routes/system/settings.routes.ts` | `server/modules/system/settings/routes/settings.routes.ts` |
| `server/routes/system/system-settings.routes.ts` | `server/modules/system/settings/routes/system-settings.routes.ts` |
| `server/controllers/system-settings.controller.ts` | `server/modules/system/settings/controllers/system-settings.controller.ts` |
| `server/controllers/infrastructure-settings.controller.ts` | `server/modules/system/settings/controllers/infrastructure-settings.controller.ts` |
| `server/services/system-settings.service.ts` | `server/modules/system/settings/services/system-settings.service.ts` |
| `server/services/infrastructure-settings.service.ts` | `server/modules/system/settings/services/infrastructure-settings.service.ts` |
| `server/validators/system-settings.validator.ts` | `server/modules/system/settings/validators/system-settings.validator.ts` |
| `server/routes/system/audit.routes.ts` | `server/modules/system/audit/routes/audit.routes.ts` |
| `server/controllers/audit.controller.ts` | `server/modules/system/audit/controllers/audit.controller.ts` |
| `server/services/audit.service.ts` | `server/modules/system/audit/services/audit.service.ts` |
| `server/routes/system/recycle-bin.routes.ts` | `server/modules/system/recycle-bin/routes/recycle-bin.routes.ts` |
| `server/controllers/recycle-bin.controller.ts` | `server/modules/system/recycle-bin/controllers/recycle-bin.controller.ts` |
| `server/services/recycle-bin.service.ts` | `server/modules/system/recycle-bin/services/recycle-bin.service.ts` |
| `server/services/recycle-bin-registry.ts` | `server/modules/system/recycle-bin/services/recycle-bin-registry.ts` |
| `server/routes/system/public.routes.ts` | `server/modules/system/public/routes/public.routes.ts` |
| `server/controllers/public.controller.ts` | `server/modules/system/public/controllers/public.controller.ts` |
| `server/services/public.service.ts` | `server/modules/system/public/services/public.service.ts` |
| `server/validators/public.validator.ts` | `server/modules/system/public/validators/public.validator.ts` |
| `server/routes/health/health.routes.ts` | `server/modules/system/health/routes/health.routes.ts` |
| `server/controllers/health.controller.ts` | `server/modules/system/health/controllers/health.controller.ts` |

The former paths above have been removed after confirming current source imports target `server/modules/system/`. `server/modules/system/index.ts` exports the router entrypoint and system-facing service interfaces. `server/modules/system/routes/index.ts` exports the six routers. `server/routes/index.ts` keeps the existing API registrations; `server/app.ts` imports the same health router from the system module for its root probe mount.
