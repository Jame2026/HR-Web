# Task 16 file map

| Previous path | Module path / compatibility path |
| --- | --- |
| `server/routes/system/reference.routes.ts` | `server/modules/reference-tools/reference/routes/reference.routes.ts` (legacy re-export retained) |
| `server/controllers/reference.controller.ts` | `server/modules/reference-tools/reference/controllers/reference.controller.ts` (legacy re-export retained) |
| `server/services/reference-data.service.ts` | `server/modules/reference-tools/reference/services/reference-data.service.ts` (legacy re-export retained) |
| `server/routes/system/tools.routes.ts` | `server/modules/reference-tools/tools/routes/tools.routes.ts` (legacy re-export retained) |
| `server/controllers/tools.controller.ts` | `server/modules/reference-tools/tools/controllers/tools.controller.ts` (legacy re-export retained) |
| `server/services/tools.service.ts` | `server/modules/reference-tools/tools/services/tools.service.ts` (legacy re-export retained) |

`server/modules/reference-tools/index.ts` exports both routers and both services. `server/modules/reference-tools/routes/index.ts` collects the routers. Attendance shift routes and leave settings routes remain under their existing owning modules and are mounted by the reference router as before. The separate organization reference handlers remain owned by the organization module.
