# Task 08 lifecycle migration map

| Previous path | Module path |
| --- | --- |
| `server/routes/onboarding/onboarding.routes.ts` | `server/modules/employee-lifecycle/routes/onboarding.routes.ts` |
| `server/controllers/onboarding.controller.ts` | `server/modules/employee-lifecycle/controllers/onboarding.controller.ts` |
| `server/controllers/onboarding-read.controller.ts` | `server/modules/employee-lifecycle/controllers/onboarding-read.controller.ts` |
| `server/services/onboarding-start.service.ts` | `server/modules/employee-lifecycle/services/onboarding-start.service.ts` |
| `server/services/onboarding-requirements.service.ts` | `server/modules/employee-lifecycle/services/onboarding-requirements.service.ts` |
| `server/services/onboarding-read.service.ts` | `server/modules/employee-lifecycle/services/onboarding-read.service.ts` |
| `server/services/onboarding-templates.ts` | `server/modules/employee-lifecycle/services/onboarding-templates.ts` |

The old paths remain compatibility re-exports for tests and scripts. Offboarding request/task routes are part of the lifecycle route module; their shared record-router and authorization behavior remain shared infrastructure. Employee, recruitment, storage, cache, and module-access services remain owned by their existing modules/shared layers.
