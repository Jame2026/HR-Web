# Task 01 file map

Owner: auth, except the authentication guard (shared middleware). Existing base repository/controller, database, SMTP, Telegram, cache and settings stay in place.

| Old path | New path | Consumers |
|---|---|---|
| server/controllers/auth.controller.ts | server/modules/auth/controllers/auth.controller.ts | server/routes/auth/auth.routes.ts |
| server/controllers/admin-auth.controller.ts | server/modules/auth/controllers/admin-auth.controller.ts | server/routes/auth/auth.routes.ts |
| server/controllers/admin-roles.controller.ts | server/modules/auth/controllers/admin-roles.controller.ts | server/routes/auth/admin-roles.routes.ts |
| server/routes/auth/auth.routes.ts | server/modules/auth/routes/auth.routes.ts | server/routes/index.ts, server/scripts/smoke-role-admin.ts |
| server/routes/auth/admin-roles.routes.ts | server/modules/auth/routes/admin-roles.routes.ts | server/routes/auth/auth.routes.ts |
| server/services/auth.service.ts | server/modules/auth/services/auth.service.ts | server/controllers/auth.controller.ts |
| server/services/admin-auth.service.ts | server/modules/auth/services/admin-auth.service.ts | server/controllers/admin-auth.controller.ts, server/controllers/recycle-bin.controller.ts |
| server/services/admin-roles.service.ts | server/modules/auth/services/admin-roles.service.ts | server/controllers/admin-roles.controller.ts |
| server/services/token.service.ts | server/modules/auth/services/token.service.ts | server/middleware/guards/auth.middleware.ts, server/scripts/browser-e2e-fixture.ts, server/scripts/smoke-attendance-records.ts, server/scripts/smoke-candidates.ts, server/scripts/smoke-employee-directory.ts, server/scripts/smoke-employee-relations.ts, server/scripts/smoke-employee-update.ts, server/scripts/smoke-leave-decisions.ts, server/scripts/smoke-leave-requests.ts, server/scripts/smoke-leave-settings.ts, server/scripts/smoke-notifications-audit.ts, server/scripts/smoke-onboarding-start.ts, server/scripts/smoke-onboarding.ts, server/scripts/smoke-organization-branches.ts, server/scripts/smoke-organization-configuration.ts, server/scripts/smoke-organization-divisions.ts, server/scripts/smoke-organization-work-sites.ts, server/scripts/smoke-overtime.ts, server/scripts/smoke-package7-prerequisites.ts, server/scripts/smoke-payroll-finance.ts, server/scripts/smoke-recruitment-templates.ts, server/scripts/smoke-recycle-bin.ts, server/scripts/smoke-role-admin.ts, server/scripts/smoke-schedule-templates.ts, server/scripts/smoke-self-attendance.ts, server/scripts/smoke-self-service.ts, server/scripts/smoke-shifts.ts, server/scripts/smoke-storage-employee-access.ts, server/scripts/smoke-system-settings.ts, server/scripts/smoke-tasks-api.ts, server/scripts/smoke-terminal.ts, server/scripts/smoke-unity-access.ts, server/scripts/test-e2e.ts, server/services/auth.service.ts, server/services/password-reset.service.ts |
| server/services/otp.service.ts | server/modules/auth/services/otp.service.ts | server/controllers/auth.controller.ts |
| server/services/password-reset.service.ts | server/modules/auth/services/password-reset.service.ts | server/controllers/admin-auth.controller.ts, server/controllers/auth.controller.ts, server/services/auth.service.ts |
| server/services/webauthn.service.ts | server/modules/auth/services/webauthn.service.ts | server/controllers/auth.controller.ts |
| server/services/role-grant-policy.ts | server/modules/auth/policies/role-grant-policy.ts | server/controllers/admin-roles.controller.ts, server/controllers/recycle-bin.controller.ts, server/services/admin-roles.service.ts, server/tests/unit/role-grant-policy.test.ts |
| server/models/auth.repository.ts | server/modules/auth/repositories/auth.repository.ts | server/services/auth.service.ts |
| server/validators/auth.validator.ts | server/modules/auth/validators/auth.validator.ts | server/controllers/admin-auth.controller.ts, server/controllers/auth.controller.ts, server/routes/auth/auth.routes.ts, server/services/auth.service.ts |
| server/tests/unit/role-grant-policy.test.ts | server/modules/auth/tests/role-grant-policy.test.ts |  |
| server/middleware/guards/auth.middleware.ts | server/shared/middleware/auth.middleware.ts | server/middleware/auth.middleware.ts, server/middleware/guards/index.ts, server/routes/attendance/terminal.routes.ts |

Legacy paths retain explicit re-exports for external scripts. Internal consumers will use canonical paths. No new repositories or interfaces are introduced.
