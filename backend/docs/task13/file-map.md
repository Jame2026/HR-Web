# Task 13 file map

| Previous path | Current path | Owner / purpose |
| --- | --- | --- |
| `server/routes/it-management/it-ticket.routes.ts` | `server/modules/it-management/tickets/routes/it-ticket.routes.ts` | Ticket API routes |
| `server/controllers/it-ticket.controller.ts` | `server/modules/it-management/tickets/controllers/it-ticket.controller.ts` | Ticket validation, authorization and responses |
| `server/services/it-ticket.service.ts` | `server/modules/it-management/tickets/services/it-ticket.service.ts` | Ticket persistence and status lifecycle |
| `server/routes/it-management/it-asset.routes.ts` | `server/modules/it-management/assets/routes/it-asset.routes.ts` | Asset API routes |
| Inline asset route schema | `server/modules/it-management/validators/it-asset.validator.ts` | Existing asset request validation schema |
| `server/controllers/it-asset.controller.ts` | `server/modules/it-management/assets/controllers/it-asset.controller.ts` | Asset authorization and request handling |
| `server/services/it-asset.service.ts` | `server/modules/it-management/assets/services/it-asset.service.ts` | Asset persistence, assignment and soft deletion |
| `server/routes/it-management/it-management-data.routes.ts` | `server/modules/it-management/reporting/routes/it-management-data.routes.ts` | Management report route |
| `server/controllers/it-management-data.controller.ts` | `server/modules/it-management/reporting/controllers/it-management-data.controller.ts` | Branch access and report response |
| `server/services/it-management-data.service.ts` | `server/modules/it-management/reporting/services/it-management-data.service.ts` | Branch-scoped asset, ticket and employee data |
| `server/routes/index.ts` | Same | Imports the module exports while keeping all three API mount positions unchanged |

Cross-module database consumers remain in employee profile service, analytics service, recycle-bin registry, and employee-lifecycle offboarding. Compatibility exports at the original paths point to the module implementations and do not instantiate duplicate services.
