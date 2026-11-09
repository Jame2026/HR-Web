# Task 11 file map

| Previous path | Current path | Owner / purpose |
| --- | --- | --- |
| `server/controllers/training-room.controller.ts` | `server/modules/meetings-training/meeting-rooms/controllers/meeting-rooms.controller.ts` | Meeting room CRUD, bookings, decisions and cancellations |
| `server/controllers/training-room.controller.ts` | `server/modules/meetings-training/training/controllers/training-scheduling.controller.ts` | Training room schedule, course booking and attendee lookup |
| `server/controllers/training-room.controller.ts` | `server/modules/meetings-training/shared/booking-helpers.ts` | Shared validation, booking actor/audit helpers and time conversion |
| `server/services/training-room-data.service.ts` | `server/modules/meetings-training/shared/services/training-room-data.service.ts` | Existing room and training persistence boundary |
| `server/routes/training/training-room.routes.ts` | `server/modules/meetings-training/routes/index.ts` and `server/modules/meetings-training/index.ts` | Authenticated composition and module export; old route file re-exports for compatibility |
| `server/routes/index.ts` | `server/routes/index.ts` | Root API mount now imports the module entry point |
| `server/modules/employee-relations/routes/employee-relations.routes.ts` | Same | `/hr` mount imports the module entry point before the `/hr` catch-all routes |

Shared dependencies remain in their existing owners: authentication and module/record access middleware, Prisma client, HTTP errors, and employee projection.
