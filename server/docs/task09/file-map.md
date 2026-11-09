# Task 09 payroll and finance migration map

| Previous path | Module path |
| --- | --- |
| `server/routes/payroll/payroll-finance.routes.ts` (payroll section) | `server/modules/payroll-finance/routes/payroll.routes.ts` |
| `server/routes/payroll/payroll-finance.routes.ts` (finance section) | `server/modules/payroll-finance/routes/finance.routes.ts` |
| `server/routes/payroll/payroll-finance.routes.ts` (benefits section) | `server/modules/payroll-finance/routes/benefits.routes.ts` |
| `server/routes/payroll/payroll-finance.routes.ts` (work-log section) | `server/modules/payroll-finance/routes/work-logs.routes.ts` |

The old combined route file is retained as a compatibility barrel. `server/modules/payroll-finance/index.ts` exports the four route families, and the central router imports those exports directly. The current implementation uses the shared `recordRouter` and `branchRecordRouter`; there were no payroll-specific controllers, calculation services, or validators outside those generic shared handlers to relocate.

Shared authentication, authorization/branch scoping, model parsing, serialization, audit writing, Prisma access, employee relations, and reporting remain in their current owners.
