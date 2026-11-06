# Task 03 file map

Owner: Employee Relations. Shared record router, authentication, training rooms and employee projection stay in their current modules.

| Old path | New path | Consumers |
|---|---|---|
| server/routes/employees/employee-relations.routes.ts | server/modules/employee-relations/routes/employee-relations.routes.ts | server/routes/index.ts, server/scripts/smoke-employee-relations.ts, server/scripts/smoke-package7-prerequisites.ts |
| server/controllers/employee-relations.controller.ts | server/modules/employee-relations/controllers/employee-relations.controller.ts | server/routes/employees/employee-relations.routes.ts |
| server/services/employee-relations.service.ts | server/modules/employee-relations/services/employee-relations.service.ts | server/controllers/employee-relations.controller.ts |
