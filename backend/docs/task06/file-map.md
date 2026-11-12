# Task 06 file map

Leave owns request and settings routes, decision workflows, policies, validation and data access. Shared authentication, database, notification transport, employee data and attendance scheduling stay with their current owners. Settings remain mounted under /reference. Old paths are compatibility exports.

| Old path | New path | Direct pre-migration consumers |
|---|---|---|
| server/routes/leave/leave-request.routes.ts | server/modules/leave/routes/leave-request.routes.ts | server/routes/leave/leave.routes.ts, server/scripts/smoke-leave-requests.ts |
| server/routes/leave/leave-settings.routes.ts | server/modules/leave/routes/leave-settings.routes.ts | server/routes/system/reference.routes.ts, server/scripts/smoke-leave-settings.ts, server/scripts/smoke-self-service.ts |
| server/routes/leave/leave.routes.ts | server/modules/leave/routes/leave.routes.ts | server/routes/index.ts, server/scripts/smoke-leave-decisions.ts |
| server/controllers/leave.controller.ts | server/modules/leave/controllers/leave.controller.ts | server/routes/leave/leave.routes.ts |
| server/controllers/leave-request-mutation.controller.ts | server/modules/leave/controllers/leave-request-mutation.controller.ts | server/routes/leave/leave-request.routes.ts |
| server/controllers/leave-settings-data.controller.ts | server/modules/leave/controllers/leave-settings-data.controller.ts | server/routes/leave/leave-settings.routes.ts |
| server/services/leave.service.ts | server/modules/leave/services/leave.service.ts | server/controllers/leave.controller.ts, server/scripts/test-e2e.ts |
| server/services/leave-request-mutation.service.ts | server/modules/leave/services/leave-request-mutation.service.ts | server/controllers/leave-request-mutation.controller.ts |
| server/services/leave-settings-data.service.ts | server/modules/leave/services/leave-settings-data.service.ts | server/controllers/leave-settings-data.controller.ts |
| server/services/leave-decision-transaction.ts | server/modules/leave/services/leave-decision-transaction.ts | server/controllers/leave.controller.ts, server/services/leave-policy-resolver.ts, server/tests/integration/leave-decision-transaction.test.ts |
| server/services/leave-decision-notifier.ts | server/modules/leave/services/leave-decision-notifier.ts | server/controllers/leave.controller.ts |
| server/services/leave-approval-policy.ts | server/modules/leave/policies/leave-approval-policy.ts | server/controllers/leave.controller.ts, server/services/leave-decision-transaction.ts, server/tests/unit/leave-approval-policy.test.ts |
| server/services/leave-policy-selection.ts | server/modules/leave/policies/leave-policy-selection.ts | server/services/leave-policy-resolver.ts, server/tests/unit/leave-policy-selection.test.ts |
| server/services/leave-policy-resolver.ts | server/modules/leave/policies/leave-policy-resolver.ts | server/controllers/leave.controller.ts, server/tests/unit/leave-policy-resolver.test.ts |
| server/models/leave.repository.ts | server/modules/leave/repositories/leave.repository.ts | server/services/leave.service.ts |
| server/validators/leave.validator.ts | server/modules/leave/validators/leave.validator.ts | server/routes/leave/leave.routes.ts, server/services/leave.service.ts |
