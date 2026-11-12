# Task 15 file map

| Previous path | Module path / compatibility path |
| --- | --- |
| `server/routes/system/notifications.routes.ts` | `server/modules/notifications/notifications/routes/notifications.routes.ts` (legacy re-export retained) |
| `server/controllers/notification.controller.ts` | `server/modules/notifications/notifications/controllers/notification.controller.ts` (legacy re-export retained) |
| `server/services/notification.service.ts` | `server/modules/notifications/notifications/services/notification.service.ts` (legacy re-export retained) |
| `server/routes/system/announcements.routes.ts` | `server/modules/notifications/announcements/routes/announcements.routes.ts` (legacy re-export retained) |
| `server/controllers/announcement.controller.ts` | `server/modules/notifications/announcements/controllers/announcement.controller.ts` (legacy re-export retained) |
| `server/services/announcement.service.ts` | `server/modules/notifications/announcements/services/announcement.service.ts` (legacy re-export retained) |
| `server/routes/system/telegram.routes.ts` | `server/modules/notifications/telegram/routes/telegram.routes.ts` (legacy re-export retained) |
| `server/controllers/telegram.controller.ts` | `server/modules/notifications/telegram/controllers/telegram.controller.ts` (legacy re-export retained) |
| `server/services/telegram.service.ts` | `server/modules/notifications/telegram/services/telegram.service.ts` (legacy re-export retained) |

`server/modules/notifications/index.ts` exports the router entrypoint and stable service interfaces. `server/modules/notifications/routes/index.ts` exports the three routers. Attendance-owned notification triggers now consume `notificationService` through the module entrypoint; the attendance reminder scheduler remains under `server/modules/attendance/`.
