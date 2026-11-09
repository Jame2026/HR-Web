# Task 07 recruitment migration map

## Routes

| Previous path | Module path |
| --- | --- |
| `server/routes/recruitment/candidate.routes.ts` | `server/modules/recruitment/routes/candidate.routes.ts` |
| `server/routes/recruitment/hiring-request.routes.ts` | `server/modules/recruitment/routes/hiring-request.routes.ts` |
| `server/routes/recruitment/offer-letter.routes.ts` | `server/modules/recruitment/routes/offer-letter.routes.ts` |
| `server/routes/recruitment/recruitment-job.routes.ts` | `server/modules/recruitment/routes/recruitment-job.routes.ts` |
| `server/routes/recruitment/recruitment.routes.ts` | `server/modules/recruitment/routes/recruitment.routes.ts` |
| `server/routes/employees/employment-contract.routes.ts` | `server/modules/recruitment/routes/employment-contract.routes.ts` |

## Controllers

| Previous path | Module path |
| --- | --- |
| `server/controllers/candidate.controller.ts` | `server/modules/recruitment/controllers/candidate.controller.ts` |
| `server/controllers/hiring-request.controller.ts` | `server/modules/recruitment/controllers/hiring-request.controller.ts` |
| `server/controllers/offer-letter.controller.ts` | `server/modules/recruitment/controllers/offer-letter.controller.ts` |
| `server/controllers/recruitment-job.controller.ts` | `server/modules/recruitment/controllers/recruitment-job.controller.ts` |
| `server/controllers/recruitment-template.controller.ts` | `server/modules/recruitment/controllers/recruitment-template.controller.ts` |
| `server/controllers/hire-data.controller.ts` | `server/modules/recruitment/controllers/hire-data.controller.ts` |
| `server/controllers/employment-contract.controller.ts` | `server/modules/recruitment/controllers/employment-contract.controller.ts` |

## Services

| Previous path | Module path |
| --- | --- |
| `server/services/candidate.service.ts` | `server/modules/recruitment/services/candidate.service.ts` |
| `server/services/hiring-request.service.ts` | `server/modules/recruitment/services/hiring-request.service.ts` |
| `server/services/offer-letter.service.ts` | `server/modules/recruitment/services/offer-letter.service.ts` |
| `server/services/recruitment-job.service.ts` | `server/modules/recruitment/services/recruitment-job.service.ts` |
| `server/services/recruitment-template.service.ts` | `server/modules/recruitment/services/recruitment-template.service.ts` |
| `server/services/hire-data.service.ts` | `server/modules/recruitment/services/hire-data.service.ts` |
| `server/services/employment-contract.service.ts` | `server/modules/recruitment/services/employment-contract.service.ts` |

## Validators

| Previous path | Module path |
| --- | --- |
| `server/validators/candidate.validator.ts` | `server/modules/recruitment/validators/candidate.validator.ts` |
| `server/validators/hiring-request.validator.ts` | `server/modules/recruitment/validators/hiring-request.validator.ts` |
| `server/validators/offer-letter.validator.ts` | `server/modules/recruitment/validators/offer-letter.validator.ts` |
| `server/validators/employment-contract.validator.ts` | `server/modules/recruitment/validators/employment-contract.validator.ts` |

The previous paths remain as compatibility re-exports. `server/modules/recruitment/index.ts` is the public module entry point, and the central router imports that entry point directly.

## Ownership and boundaries

- Employment contracts belong to recruitment because the implementation is candidate/offer-linked and is mounted only at `/recruitment/contracts`. The former `routes/employees` path is retained solely as a compatibility export.
- Shared authentication, authorization middleware, Prisma access, storage, and error handling remain shared infrastructure.
- Recruitment retains the explicit candidate-to-employee/onboarding handoff; onboarding and employee ownership are unchanged.
- No Prisma schema, migration, public URL, middleware order, or external integration contract was moved or changed.
