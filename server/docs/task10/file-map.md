# Task 10 missions migration map

| Previous path | Module path |
| --- | --- |
| `server/routes/missions/missions.routes.ts` | `server/modules/missions/routes/missions.routes.ts` |
| `server/routes/missions/missions.helpers.ts` | `server/modules/missions/missions/helpers/missions.helpers.ts` |
| `server/controllers/missions.controller.ts` | `server/modules/missions/missions/controllers/missions.controller.ts` |
| `server/services/missions.service.ts` | `server/modules/missions/missions/services/missions.service.ts` |

The mission old paths remain compatibility re-exports. `server/modules/missions/index.ts` exports the mission route and is imported by the central router. Mission scheduling continues to use its existing data model internally. `server/validators/missions.validator.ts` remains shared because attendance working-outside code consumes its UUID and employee-selection helpers. Attendance rules and outside-work attendance synchronization remain owned by the attendance module; employee projection, Telegram notifications, authentication, and Prisma access remain shared or in their existing owners.
