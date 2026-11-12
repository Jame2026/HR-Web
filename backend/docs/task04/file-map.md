# Task 04 file map

Organization owns configuration, hierarchy, reference routes and their data service. Shared authentication, employee data and infrastructure remain in their existing owners. Old paths re-export the same implementations.

| Old path | New path |
|---|---|
| server/controllers/organization-access.controller.ts | server/modules/organization/controllers/organization-access.controller.ts |
| server/controllers/organization-catalog.controller.ts | server/modules/organization/controllers/organization-catalog.controller.ts |
| server/controllers/organization-contract-type.controller.ts | server/modules/organization/controllers/organization-contract-type.controller.ts |
| server/controllers/organization-position.controller.ts | server/modules/organization/controllers/organization-position.controller.ts |
| server/controllers/organization-reference.controller.ts | server/modules/organization/controllers/organization-reference.controller.ts |
| server/controllers/organization-structure.controller.ts | server/modules/organization/controllers/organization-structure.controller.ts |
| server/controllers/organization.controller.ts | server/modules/organization/controllers/organization.controller.ts |
| server/routes/organization/branches.routes.ts | server/modules/organization/routes/branches.routes.ts |
| server/routes/organization/contract-types.routes.ts | server/modules/organization/routes/contract-types.routes.ts |
| server/routes/organization/departments.routes.ts | server/modules/organization/routes/departments.routes.ts |
| server/routes/organization/divisions.routes.ts | server/modules/organization/routes/divisions.routes.ts |
| server/routes/organization/employee-levels.routes.ts | server/modules/organization/routes/employee-levels.routes.ts |
| server/routes/organization/employee-types.routes.ts | server/modules/organization/routes/employee-types.routes.ts |
| server/routes/organization/organization-configuration.routes.ts | server/modules/organization/routes/organization-configuration.routes.ts |
| server/routes/organization/organization-work-sites.routes.ts | server/modules/organization/routes/organization-work-sites.routes.ts |
| server/routes/organization/organization.routes.ts | server/modules/organization/routes/organization.routes.ts |
| server/routes/organization/positions.routes.ts | server/modules/organization/routes/positions.routes.ts |
| server/routes/organization/shared.ts | server/modules/organization/routes/shared.ts |
| server/routes/organization/unity-apps.routes.ts | server/modules/organization/routes/unity-apps.routes.ts |
| server/services/organization-data.service.ts | server/modules/organization/services/organization-data.service.ts |
