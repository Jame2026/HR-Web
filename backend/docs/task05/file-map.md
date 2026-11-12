# Task 05 attendance and time migration map

The route, controller and service implementation has been consolidated in `server/modules/attendance/`; the former flat paths remain thin compatibility exports where internal tests or consumers still reference them.

| Previous area | Current module location |
| --- | --- |
| `server/routes/attendance/*.routes.ts` | `server/modules/attendance/routes/` |
| `server/controllers/attendance*.controller.ts`, `biometric.controller.ts`, `holiday.controller.ts`, `shift.controller.ts`, `schedule-template.controller.ts`, `terminal.controller.ts`, `time-request.controller.ts` | `server/modules/attendance/controllers/` |
| `server/services/attendance*.service.ts`, `holiday.service.ts`, `shift.service.ts`, `schedule-template.service.ts`, `time-request.service.ts`, `self-attendance.service.ts`, `web-attendance-rules.ts`, `outside-work-attendance.service.ts`, `working-outside.service.ts` | `server/modules/attendance/services/` |
| `server/services/biometric.service.ts`, `terminal.service.ts`, `terminal-commands.ts` | `server/modules/attendance/integrations/biometric/` |
| `server/services/attendance-access-policy.ts` | `server/modules/attendance/policies/attendance-access-policy.ts` |
| `server/services/telegram-attendance-reminder.service.ts` | `server/modules/attendance/services/telegram-attendance-reminder.service.ts` |

`employee-shift.service.ts` is employee-owned and resides in `server/modules/employees/services/`, because it manages employee shift assignments. Shared time calculations, authentication/attendance guards, Prisma access and notification delivery remain in their existing shared layers.

`server/modules/attendance/index.ts` exports the attendance, holiday, biometric, terminal and working-outside route families. The central router imports those exports and retains their original prefixes.
