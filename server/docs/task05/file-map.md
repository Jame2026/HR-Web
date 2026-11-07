# Task 05 file map

Attendance owns the listed routes, workflows and device integration. Authentication, shared access guards, infrastructure, employee-owned shift code, scheduled jobs and Telegram delivery remain with their current owners. Compatibility exports preserve existing consumers.

| Old path | New path | Direct pre-migration consumers |
|---|---|---|
| server/routes/attendance/attendance.routes.ts | server/modules/attendance/routes/attendance.routes.ts | server/routes/index.ts, server/scripts/smoke-attendance-records.ts, server/scripts/smoke-overtime.ts, server/scripts/smoke-self-attendance.ts, server/scripts/smoke-terminal.ts |
| server/routes/attendance/biometric.routes.ts | server/modules/attendance/routes/biometric.routes.ts | server/app.ts, server/routes/index.ts |
| server/routes/attendance/holidays.routes.ts | server/modules/attendance/routes/holidays.routes.ts | server/routes/index.ts |
| server/routes/attendance/schedule-templates.routes.ts | server/modules/attendance/routes/schedule-templates.routes.ts | server/routes/attendance/attendance.routes.ts, server/scripts/smoke-schedule-templates.ts, server/scripts/smoke-self-service.ts |
| server/routes/attendance/shifts.routes.ts | server/modules/attendance/routes/shifts.routes.ts | server/routes/system/reference.routes.ts, server/scripts/smoke-shifts.ts |
| server/routes/attendance/terminal.routes.ts | server/modules/attendance/routes/terminal.routes.ts | server/routes/attendance/attendance.routes.ts, server/routes/index.ts, server/scripts/smoke-organization-configuration.ts |
| server/routes/attendance/time-requests.routes.ts | server/modules/attendance/routes/time-requests.routes.ts | server/routes/attendance/attendance.routes.ts |
| server/routes/attendance/working-outside.routes.ts | server/modules/attendance/routes/working-outside.routes.ts | server/routes/index.ts |
| server/controllers/attendance.controller.ts | server/modules/attendance/controllers/attendance.controller.ts | server/routes/attendance/attendance.routes.ts |
| server/controllers/attendance-notification.controller.ts | server/modules/attendance/controllers/attendance-notification.controller.ts | server/routes/attendance/attendance.routes.ts |
| server/controllers/biometric.controller.ts | server/modules/attendance/controllers/biometric.controller.ts | server/routes/attendance/biometric.routes.ts |
| server/controllers/holiday.controller.ts | server/modules/attendance/controllers/holiday.controller.ts | server/routes/attendance/holidays.routes.ts |
| server/controllers/shift.controller.ts | server/modules/attendance/controllers/shift.controller.ts | server/routes/attendance/shifts.routes.ts |
| server/controllers/schedule-template.controller.ts | server/modules/attendance/controllers/schedule-template.controller.ts | server/routes/attendance/schedule-templates.routes.ts |
| server/controllers/terminal.controller.ts | server/modules/attendance/controllers/terminal.controller.ts | server/routes/attendance/terminal.routes.ts |
| server/controllers/time-request.controller.ts | server/modules/attendance/controllers/time-request.controller.ts | server/routes/attendance/time-requests.routes.ts |
| server/controllers/working-outside.controller.ts | server/modules/attendance/controllers/working-outside.controller.ts | server/routes/attendance/working-outside.routes.ts |
| server/services/attendance.service.ts | server/modules/attendance/services/attendance.service.ts | server/controllers/attendance.controller.ts, server/services/biometric.service.ts |
| server/services/attendance-operations.service.ts | server/modules/attendance/services/attendance-operations.service.ts | server/routes/attendance/attendance.routes.ts |
| server/services/attendance-notification.service.ts | server/modules/attendance/services/attendance-notification.service.ts | server/controllers/attendance-notification.controller.ts |
| server/services/biometric.service.ts | server/modules/attendance/integrations/biometric/biometric.service.ts | server/controllers/attendance.controller.ts, server/controllers/biometric.controller.ts, server/server.ts |
| server/services/holiday.service.ts | server/modules/attendance/services/holiday.service.ts | server/controllers/holiday.controller.ts |
| server/services/working-outside.service.ts | server/modules/attendance/services/working-outside.service.ts | server/controllers/working-outside.controller.ts |
| server/services/self-attendance.service.ts | server/modules/attendance/services/self-attendance.service.ts | server/controllers/tasks.controller.ts, server/routes/attendance/attendance.routes.ts, server/scripts/smoke-self-attendance.ts |
| server/services/outside-work-attendance.service.ts | server/modules/attendance/services/outside-work-attendance.service.ts | server/controllers/tasks.controller.ts |
| server/services/shift.service.ts | server/modules/attendance/services/shift.service.ts | server/controllers/shift.controller.ts |
| server/services/schedule-template.service.ts | server/modules/attendance/services/schedule-template.service.ts | server/controllers/schedule-template.controller.ts |
| server/services/terminal.service.ts | server/modules/attendance/integrations/biometric/terminal.service.ts | server/controllers/terminal.controller.ts |
| server/services/time-request.service.ts | server/modules/attendance/services/time-request.service.ts |  |
| server/services/web-attendance-rules.ts | server/modules/attendance/services/web-attendance-rules.ts | server/controllers/tasks.controller.ts, server/services/outside-work-attendance.service.ts, server/services/self-attendance.service.ts, server/services/tasks-data.service.ts, server/tests/unit/web-attendance-rules.test.ts |
| server/services/terminal-commands.ts | server/modules/attendance/integrations/biometric/terminal-commands.ts | server/tests/unit/terminal-commands.test.ts |
| server/validators/attendance.validator.ts | server/modules/attendance/validators/attendance.validator.ts | server/routes/attendance/attendance.routes.ts |
| server/validators/working-outside.validator.ts | server/modules/attendance/validators/working-outside.validator.ts | server/controllers/working-outside.controller.ts, server/routes/attendance/working-outside.routes.ts, server/services/working-outside.service.ts |
| server/models/attendance.repository.ts | server/modules/attendance/repositories/attendance.repository.ts | server/services/attendance.service.ts, server/services/biometric.service.ts |
| server/models/biometric.repository.ts | server/modules/attendance/repositories/biometric.repository.ts | server/services/biometric.service.ts |
| server/models/time-request.repository.ts | server/modules/attendance/repositories/time-request.repository.ts | server/services/time-request.service.ts |
| server/types/attendance.types.ts | server/modules/attendance/types/attendance.types.ts | server/models/attendance.repository.ts, server/services/attendance.service.ts, server/services/biometric.service.ts |
| server/types/biometric.types.ts | server/modules/attendance/types/biometric.types.ts | server/services/biometric.service.ts |
| server/services/attendance-access-policy.ts | server/modules/attendance/policies/attendance-access-policy.ts | server/middleware/guards/attendance-access.middleware.ts, server/tests/unit/attendance-access.test.ts |
