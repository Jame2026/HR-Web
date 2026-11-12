# Task 02 file map

Owner: Employees. Employee relations and employment contracts remain in their current domains; shared database, guards, cache, base repository/controller and module-access policy stay in place. The employee shift reader moves with its controller while its existing reference/managed-shifts mount is preserved. Existing repositories are moved, not redesigned.

| Old path | New path | Consumers |
|---|---|---|
| server/controllers/employee.controller.ts | server/modules/employees/controllers/employee.controller.ts | server/routes/employees/employee.routes.ts |
| server/services/employee.service.ts | server/modules/employees/services/employee.service.ts | server/controllers/employee.controller.ts |
| server/controllers/employee-profile.controller.ts | server/modules/employees/controllers/employee-profile.controller.ts | server/routes/employees/employee.routes.ts |
| server/services/employee-profile.service.ts | server/modules/employees/services/employee-profile.service.ts | server/controllers/employee-profile.controller.ts |
| server/controllers/employee-mutation.controller.ts | server/modules/employees/controllers/employee-mutation.controller.ts | server/routes/employees/employee-mutations.routes.ts |
| server/services/employee-mutation.service.ts | server/modules/employees/services/employee-mutation.service.ts | server/controllers/employee-mutation.controller.ts |
| server/controllers/employee-bulk-delete.controller.ts | server/modules/employees/controllers/employee-bulk-delete.controller.ts | server/routes/employees/employee-mutations.routes.ts |
| server/services/employee-bulk-delete.service.ts | server/modules/employees/services/employee-bulk-delete.service.ts | server/controllers/employee-bulk-delete.controller.ts |
| server/controllers/employee-duplicate.controller.ts | server/modules/employees/controllers/employee-duplicate.controller.ts | server/routes/employees/employee-mutations.routes.ts |
| server/services/employee-duplicate.service.ts | server/modules/employees/services/employee-duplicate.service.ts | server/controllers/employee-duplicate.controller.ts |
| server/controllers/employee-rate-item.controller.ts | server/modules/employees/controllers/employee-rate-item.controller.ts | server/routes/employees/employee-rate-items.routes.ts |
| server/services/employee-rate-item.service.ts | server/modules/employees/services/employee-rate-item.service.ts | server/controllers/employee-rate-item.controller.ts |
| server/controllers/employee-settings.controller.ts | server/modules/employees/controllers/employee-settings.controller.ts | server/routes/employees/employee-fields.routes.ts |
| server/services/employee-settings.service.ts | server/modules/employees/services/employee-settings.service.ts | server/controllers/employee-settings.controller.ts |
| server/controllers/employee-shift.controller.ts | server/modules/employees/controllers/employee-shift.controller.ts | server/routes/attendance/shifts.routes.ts |
| server/services/employee-shift.service.ts | server/modules/employees/services/employee-shift.service.ts | server/controllers/employee-shift.controller.ts |
| server/routes/employees/employee.routes.ts | server/modules/employees/routes/employee.routes.ts | server/routes/index.ts, server/scripts/smoke-employee-directory.ts, server/scripts/smoke-employee-update.ts, server/scripts/smoke-organization-branches.ts, server/scripts/smoke-organization-configuration.ts |
| server/routes/employees/employee-fields.routes.ts | server/modules/employees/routes/employee-fields.routes.ts | server/routes/employees/employee.routes.ts |
| server/routes/employees/employee-mutations.routes.ts | server/modules/employees/routes/employee-mutations.routes.ts | server/routes/employees/employee.routes.ts |
| server/routes/employees/employee-rate-items.routes.ts | server/modules/employees/routes/employee-rate-items.routes.ts | server/routes/employees/employee.routes.ts |
| server/validators/employee.validator.ts | server/modules/employees/validators/employee.validator.ts | server/routes/employees/employee.routes.ts, server/services/employee.service.ts |
| server/validators/employee-settings.validator.ts | server/modules/employees/validators/employee-settings.validator.ts | server/controllers/employee-settings.controller.ts, server/routes/employees/employee-fields.routes.ts, server/services/employee-settings.service.ts |
| server/models/employee.repository.ts | server/modules/employees/repositories/employee.repository.ts | server/services/employee.service.ts |
| server/services/employee-update-policy.ts | server/modules/employees/policies/employee-update-policy.ts | server/controllers/employee-mutation.controller.ts, server/tests/unit/employee-update-policy.test.ts |
| server/services/employee-projection.ts | server/modules/employees/mappers/employee-projection.ts | server/controllers/candidate.controller.ts, server/controllers/employee-mutation.controller.ts, server/controllers/employee-relations.controller.ts, server/controllers/employee.controller.ts, server/controllers/organization-access.controller.ts, server/controllers/record-router.controller.ts, server/controllers/tasks.controller.ts, server/controllers/training-room.controller.ts, server/routes/organization/unity-apps.routes.ts, server/tests/unit/employee-projection.test.ts |
| server/tests/unit/employee-update-policy.test.ts | server/modules/employees/tests/employee-update-policy.test.ts |  |
| server/tests/unit/employee-projection.test.ts | server/modules/employees/tests/employee-projection.test.ts |  |
