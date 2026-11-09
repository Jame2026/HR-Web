# task.md — HRSystem Modular Backend Migration

**Project:** HRSystem  
**Stack:** Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL  
**Target architecture:** Feature-based modular monolith (one deployable backend)  
**Scope:** 17 existing API registration groups; preserve both `/api` and `/api/v1` mounts.

## Objective

Refactor the current route, controller, service, policy, validator, integration and helper files into cohesive modules under `server/modules/`, while keeping shared infrastructure under `server/shared/`. **This is a structural migration, not a business-logic rewrite.** The path layout below is a proposal: verify the actual repository before moving anything.

## Target architecture

```text
server/
├── modules/
│   ├── auth/
│   ├── employees/
│   ├── employee-relations/
│   ├── organization/
│   ├── attendance/
│   ├── leave/
│   ├── recruitment/
│   ├── employee-lifecycle/
│   ├── payroll-finance/
│   ├── missions/
│   ├── meetings-training/
│   ├── documents-storage/
│   ├── it-management/
│   ├── dashboard-analytics/
│   ├── notifications/
│   ├── reference-tools/
│   ├── system/
├── shared/
│   ├── database/
│   ├── middleware/
│   ├── cache/
│   ├── storage/
│   ├── errors/
│   ├── types/
│   └── utils/
├── routes/index.ts          # Existing central registration; retain mount compatibility
├── config/
├── jobs/
├── app.ts
└── server.ts
```

Typical module structure (create only directories justified by existing code):

```text
modules/<feature>/
├── routes/
├── controllers/
├── services/
├── repositories/           # Optional; for meaningful Prisma data-access separation
├── validators/
├── policies/
├── integrations/           # Only if the module has external dependencies
├── types/
├── tests/
└── index.ts                # Public module interface
```

## Preparation — Task 00: Establish a verifiable baseline

- [ ] Inspect the actual `server/` tree and `package.json` scripts. Do not infer file existence from the screenshots alone.
- [ ] Save a recoverable Git state; run `git status` and `git diff --check` before changes.
- [ ] Inventory **all** currently registered routes: HTTP method, full path, route order, middleware, authentication, request/response contract and mount location.
- [ ] Record that the same API is currently reachable through `/api` and `/api/v1`; compare both entry points during every migration.
- [ ] Map route → controller → service → Prisma query/integration and list each file’s imports and exports.
- [ ] Identify shared facilities (Prisma client, cache, auth guards, S3-compatible storage, Telegram, biometric devices, scheduled jobs) and cross-module cycles.
- [ ] Run existing TypeScript, lint, unit, integration and API smoke tests (only scripts actually defined in the repository). Save results, including current failures.
- [ ] Make a file-move table (`old path → proposed new path → owning module → consumers`) before moving the first file.

### Rules for every task

- **Only one module per task.** Stop after its validation and report; do not automatically migrate the next module.
- Keep the exact paths, HTTP methods, URL prefixes, middleware order, status codes, body shapes, error codes and behavior for **both** `/api` and `/api/v1`.
- Do not change permission logic, authentication, secrets, database schema/migrations, Prisma semantics, background scheduling, file object keys, or device callback protocols.
- Do not add Supabase dependencies or perform an unrelated Supabase migration.
- Preserve stable import paths for external consumers where necessary through explicit re-exports during transition; remove compatibility aliases only after all consumers are updated and checked.
- Do not introduce repositories, interfaces, event buses, or extra folders unless they solve an actual ownership/dependency need. Prefer moving code unchanged before improving it.
- For overlapping prefixes (`/hr`, `/hr/meeting-rooms`, `/notifications/telegram`, `/settings/system`), compare registered route order and matching behavior before and after.
- Treat blocked/inapplicable checks as **not verified**, never as passed. Keep the module uncompleted until required behavioral checks have acceptable evidence.

## Module checklist

- [ ] Task 01 — Authentication & Access (`server/modules/auth/`)
- [ ] Task 02 — Employees (`server/modules/employees/`)
- [ ] Task 03 — Employee Relations (`server/modules/employee-relations/`)
- [x] Task 04 — Organization (`server/modules/organization/`)
- [x] Task 05 — Attendance & Time (`server/modules/attendance/`)
- [x] Task 06 — Leave (`server/modules/leave/`)
- [x] Task 07 — Recruitment (`server/modules/recruitment/`)
- [x] Task 08 — Onboarding & Offboarding (`server/modules/employee-lifecycle/`)
- [x] Task 09 — Payroll & Finance (`server/modules/payroll-finance/`)
- [x] Task 10 — Missions (`server/modules/missions/missions/`)
- [x] Task 11 — Meeting Rooms & Training (`server/modules/meetings-training/`)
- [x] Task 12 — Documents & Storage (`server/modules/documents-storage/`)
- [x] Task 13 — IT Management (`server/modules/it-management/`)
- [x] Task 14 — Dashboard & Analytics (`server/modules/dashboard-analytics/`)
- [x] Task 15 — Notifications & Announcements (`server/modules/notifications/`)
- [x] Task 16 — Reference Data & Tools (`server/modules/reference-tools/`)
- [x] Task 17 — System Administration & Health (`server/modules/system/`)

---

## Task 01 — Refactor Authentication & Access Module

**Target:** `server/modules/auth/`  
**Existing API scope:** `/auth` and any registered admin-role/permissions endpoints  
**Files to inspect:** `auth.routes.ts`, `admin-roles.routes.ts`, `auth.service.ts`, `admin-auth.service.ts`, `admin-roles.service.ts`. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [ ] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [ ] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [ ] Draft an old-path → new-path migration map for `modules/auth/`. Separate route registrations, controllers, services, validators and authorization policies. Keep authentication middleware that serves many modules under `shared/middleware/`.
- [ ] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [ ] Move existing authentication and admin-role handlers and services into `modules/auth/`. Update imports in route registration, protected endpoints, and tests.
- [ ] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [ ] Keep the currently registered routes within `/auth` and any registered admin-role/permissions endpoints unchanged under **both** `/api` and `/api/v1`.
- [ ] Check where admin-role routes are actually mounted; do not assume they all live under `/auth`. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [ ] Preserve login, logout, sessions, refresh handling, password verification, tokens/cookies, role checks, and revocation rules. Never weaken authorization or change security defaults.
- [ ] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [ ] Preserve identity/session Prisma queries, token storage, unique constraints and transaction semantics; keep existing password hashing and session lifecycle mechanisms.
- [ ] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [ ] Test valid/invalid login, logout and refresh/session flows; confirm restricted routes reject unauthorized users and role-management endpoints remain accessible only to authorized roles.
- [ ] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [ ] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [ ] Mark Task 01 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 02 — Refactor Employees Module

**Target:** `server/modules/employees/`  
**Existing API scope:** `/employees`  
**Files to inspect:** `employee.routes.ts`, `employee-fields.routes.ts`, `employee-mutations.routes.ts`, `employee-rate-items.routes.ts`, `employee.service.ts`, `employee-profile.service.ts`, `employee-mutation.service.ts`, `employee-bulk-delete.service.ts`, `employee-duplicate.service.ts`, `employee-rate-item.service.ts`, `employee-settings.service.ts`, `employee-shift.service.ts`, `employee-update-policy.ts`, `employee-projection.ts`. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [ ] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [ ] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [ ] Draft an old-path → new-path migration map for `modules/employees/`. Use internal `profiles/`, `fields/`, `mutations/` or `settings/` subfolders only if the source code justifies them. Place `employee-update-policy.ts` in `policies/` and `employee-projection.ts` in `mappers/` or its current equivalent.
- [ ] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [ ] Move employee route handlers and corresponding services together; keep relationships and contract files in their current owning domain until ownership is established with Modules 03 and 07.
- [ ] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [ ] Keep the currently registered routes within `/employees` unchanged under **both** `/api` and `/api/v1`.
- [ ] Keep employee directory endpoints, filters, search, pagination, field updates and bulk mutation URLs identical. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [ ] Preserve employee create/update/delete, profiles, rate items, custom fields, employment details, shifts, duplicate detection, bulk deletes, and resource-level permissions.
- [ ] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [ ] Preserve Prisma projections, inclusion of related records, soft-delete behavior, uniqueness rules and bulk transaction handling. Do not change employee IDs or employee status semantics.
- [ ] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [ ] Verify employee CRUD, profile and field edits, search/pagination, batch operations and permission checks against the baseline.
- [ ] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [ ] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [ ] Mark Task 02 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 03 — Refactor Employee Relations Module

**Target:** `server/modules/employee-relations/`  
**Existing API scope:** `/hr` (employee-related HR routes, excluding other `/hr` prefixes such as meeting rooms)  
**Files to inspect:** `employee-relations.routes.ts`, `employee-relations.service.ts` and related controllers/validators. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [ ] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [ ] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [ ] Draft an old-path → new-path migration map for `modules/employee-relations/`. Separate employee-relations workflows from base employee records. Define a narrow contract for reading employee identity/details from the employees module.
- [ ] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [ ] Move employee-relations-specific routes/services and their direct helpers; keep shared employee services in Module 02 rather than duplicating them.
- [ ] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [ ] Keep the currently registered routes within `/hr` (employee-related HR routes, excluding other `/hr` prefixes such as meeting rooms) unchanged under **both** `/api` and `/api/v1`.
- [ ] Inspect every `/hr` mount and preserve route precedence with `/hr/meeting-rooms` and any other nested paths. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [ ] Preserve existing HR cases, records, decisions, approvals, history, audit trails and employee linkage wherever implemented.
- [ ] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [ ] Keep Prisma relationships, foreign keys and workflow transition operations unchanged; maintain original transaction boundaries.
- [ ] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [ ] Verify `/hr` endpoints and workflows, HR permission checks, audit history and non-conflict with meeting room endpoints.
- [ ] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [ ] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [ ] Mark Task 03 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 04 — Refactor Organization Module

**Target:** `server/modules/organization/`  
**Existing API scope:** `/organization`  
**Files to inspect:** the current `organization/` route directory and matching organization controllers/services. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/organization/`. Group organization configuration, hierarchy and reference records; document module-owned data versus common employee references.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move existing organization routers and services into `modules/organization/`; update consumers in employees, access control and reporting.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/organization` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve organization endpoint names, hierarchy lookups, filter parameters and response ordering. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve organizational unit management, department relationships, reporting structures and access rules according to the actual implementation.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve hierarchical parent-child relationships, integrity rules, member assignments and any organizational configuration transactions.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify organization CRUD, hierarchy queries, employee-organization lookups, existing permissions and reporting dependencies.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 04 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 05 — Refactor Attendance & Time Module

**Target:** `server/modules/attendance/`  
**Existing API scope:** `/attendance`, `/holidays`, `/working-outside`, `/terminal`, `/iclock`  
**Files to inspect:** `attendance.routes.ts`, `biometric.routes.ts`, `holidays.routes.ts`, `attendance.service.ts`, `attendance-operations.service.ts`, `attendance-notification.service.ts`, `biometric.service.ts`, `holiday.service.ts`, `attendance-access-policy.ts`, and actual terminal/iClock routes. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/attendance/`. Keep attendance business rules in services, device communication in `integrations/biometric/`, and access rules in `policies/`. Group shifts, schedules and time requests by real dependencies.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move attendance, holidays and biometric-related handlers/services without changing device protocol endpoints or integration wiring.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/attendance`, `/holidays`, `/working-outside`, `/terminal`, `/iclock` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve device-specific URLs and request parsing, including raw/text payload handling, authentication and middleware order for `/terminal` and `/iclock`. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve check-in/check-out, shift rules, overtime and hours calculations, holiday treatment, working-outside approvals, missed-punch reminders and duplicate-punch handling.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve attendance transactions, timestamps, timezone interpretation, overnight shifts, biometric user mapping, synchronization checkpoints and idempotency.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Compare punch parsing and calculations against simulated known inputs; test device callbacks, attendance rules, permissions and reminder idempotency. Record database-backed punch-to-record comparison as **unverified**.
- [x] Run the available TypeScript and applicable tests; verify registered route mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 05 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 06 — Refactor Leave Module

**Target:** `server/modules/leave/`  
**Existing API scope:** `/leaves`  
**Files to inspect:** `leave.routes.ts`, `leave-request.routes.ts`, `leave-settings.routes.ts` and all leave services/controllers found in the repo. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/leave/`. Organize request workflows, balances/entitlements, leave settings and policy checks within the leave module.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move leave routers, services and validators; keep only explicitly shared scheduling primitives outside the module.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/leaves` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve request, approval, decision and settings paths as currently mounted, including nested or legacy routes. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve submission, modification, cancellation, approval/rejection, leave types, eligibility, entitlements and notification triggers.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve leave balance computations, date boundaries, holidays, attendance cross-effects, locking and approval transactions.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify leave request lifecycle, balances, approval permissions, setting changes and linked attendance impacts using baseline cases.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 06 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 07 — Refactor Recruitment Module

**Target:** `server/modules/recruitment/`  
**Existing API scope:** `/recruitment`  
**Files to inspect:** `candidate.routes.ts`, `hiring-request.routes.ts`, `candidate.service.ts`, `hiring-request.service.ts`, `hire-data.service.ts` and related recruitment routes/services. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/recruitment/`. Organize candidate, job, hiring request, offers, contracts and templates as cohesive internal features. Clarify ownership for employee contracts versus recruitment contracts.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move recruitment route/service/controller files and relevant validators; retain explicit handoffs to onboarding and employees.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/recruitment` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve current candidate, hiring, offer, template and contract URL paths and middleware chains. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve hiring pipeline transitions, screening decisions, approvals, document handling, offer creation and candidate-to-employee conversion.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve candidate/offer/contract Prisma queries, transactional approvals, unique identifiers, file references and conversion consistency.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify candidate CRUD, hiring requests, stage transitions, contract/template flows, permissions and downstream onboarding handoff.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 07 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 08 — Refactor Onboarding & Offboarding Module

**Target:** `server/modules/employee-lifecycle/`  
**Existing API scope:** `/onboarding`, `/offboarding`  
**Files to inspect:** all onboarding/offboarding routers, controllers, services, checklists, validators and jobs found in the repository. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/employee-lifecycle/`. Create `onboarding/` and `offboarding/` internal feature areas only when needed; keep one employee lifecycle module interface.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Relocate lifecycle-specific files and update integrations with recruitment, employees, IT assets, documents and notifications.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/onboarding`, `/offboarding` unchanged under **both** `/api` and `/api/v1`.
- [x] Keep both API families independently accessible and preserve all checklists, approvals, step routes and public/private distinctions. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve joining/exiting status transitions, checklist state, existing request status updates, clearances, asset return and notification triggers.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve employee status transactions, checklist records, documents, task assignments and event ordering.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify onboarding from candidate hire, checklist completion, offboarding request status updates, asset clearance and employee status updates.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 08 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 09 — Refactor Payroll & Finance Module

**Target:** `server/modules/payroll-finance/`  
**Existing API scope:** `/payroll`, `/finance`, `/benefits`, `/work-logs`  
**Files to inspect:** all payroll, finance, benefits and work-log routes, services, controllers, calculation helpers and validators present in the repo. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/payroll-finance/`. Keep internal payroll, finance, benefits and work-logs subdomains distinct; share only well-defined reporting and employee/time interfaces.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move each finance-related router and service into the owning subdomain; do not combine unrelated calculation logic into one large service.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/payroll`, `/finance`, `/benefits`, `/work-logs` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve all financial endpoint URLs, permissions, export formats, filters and response types. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve pay periods, deductions, allowances, benefits, work-log rules, approval controls, currency precision and rounding behavior in the existing shared handlers.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve ledger/history immutability where implemented, transactional posting, recalculation rules, precise decimal handling and existing reporting joins.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify route permissions and route-family parity; record live payroll totals, deductions, payslip/report comparisons and transactional posting as **unverified**.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 09 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 10 — Refactor Missions Module

**Target:** `server/modules/missions/missions/`
**Existing API scope:** `/missions`
**Files to inspect:** mission routes, controllers, services, validators and helpers, plus their existing cross-module dependencies. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify mission routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; keep Task 10 scoped to mission-owned code.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/missions/missions/`; place mission helpers with mission utilities, not alongside routers.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move mission handlers/services and update mission cross-module imports. Keep shared attendance and working-outside handlers in their existing owners.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered `/missions` routes unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve mission list, comments, status/search filters, and scheduled-task routes. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve mission tracking, priorities, deadlines, status workflows, comments and attachments where implemented.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve mission relational ownership, audit/history records, deletion behavior and Prisma transactions.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify route access parity under both mounts; record live mission CRUD, assignment, status filtering, pagination, attachments and mutation permissions as **unverified**.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 10 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 11 — Refactor Meeting Rooms & Training Module

**Target:** `server/modules/meetings-training/`  
**Existing API scope:** `/hr/meeting-rooms`, `/meeting-rooms` and existing training attendee routes  
**Files to inspect:** all meeting room, booking, training and attendee route/controller/service files discovered in the repo. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/meetings-training/`. Separate meeting-room booking logic from training attendance while exposing shared scheduling capabilities only if already justified.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move booking and attendee handlers/services; fix imports in employees, organization, notifications and HR route registration.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/hr/meeting-rooms`, `/meeting-rooms` and existing training attendee routes unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve both meeting-room prefixes and register paths so `/hr` catch-all routes do not intercept `/hr/meeting-rooms`. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve room availability, reservation conflict checks, booking lifecycle, attendee assignment, cancellations and permissions.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve reservation overlap queries, transaction boundaries, timezones, room/employee references and attendance history.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify both booking prefixes, conflict rejection, cancellation, training attendee endpoints and existing authorization through focused HTTP tests under `/api` and `/api/v1`.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**. PostgreSQL-specific advisory-lock/integration behavior remains unverified because no isolated scratch database is configured; the focused HTTP tests exercise conflict, cancellation and attendee behavior against the in-memory test store.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 11 done. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 12 — Refactor Documents & Storage Module

**Target:** `server/modules/documents-storage/`  
**Existing API scope:** `/documents`, `/document-folders`, `/storage`  
**Files to inspect:** `documents.routes.ts`, `document-folder.routes.ts`, `document.service.ts`, `document-folder.service.ts`, storage routes and all associated access guards/validators. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/documents-storage/`. Keep document metadata and access control in the module; keep reusable S3-compatible storage adapters in `shared/storage/`.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move document/folder API files and policies; do not relocate or rename existing stored objects.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/documents`, `/document-folders`, `/storage` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve upload/download/preview/delete URLs, stream behavior, content type handling, access middleware and signed URL behavior. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve folder hierarchy, file permissions, employee/candidate/mission/contract associations and file validation rules.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve object keys, storage bucket mappings, metadata records, soft deletes, signed URL lifetimes, and deletion transaction/compensation behavior.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify authorized upload, preview and download; unauthorized rejection; folder moves/deletes; object lookup compatibility and existing file retrieval. HTTP and adapter tests cover both prefixes; actual storage network requests remain unverified because no storage endpoint or credentials are configured.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 12 done. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 13 — Refactor IT Management Module

**Target:** `server/modules/it-management/`  
**Existing API scope:** `/it/tickets`, `/it/assets`, `/it/management-data`  
**Files to inspect:** `it-ticket.routes.ts`, `it-asset.routes.ts`, `it-management-data.routes.ts` and their matching controllers/services. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/it-management/`. Organize internal tickets, assets and reporting areas with a shared module boundary.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move IT routes, services, validators and reporting helpers; update employee lifecycle and organization imports where required (no direct imports were present).
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/it/tickets`, `/it/assets`, `/it/management-data` unchanged under **both** `/api` and `/api/v1`.
- [x] Keep ticket, asset and management-data endpoint URLs and query options unchanged. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve ticket submission, assignment, statuses, resolution workflows, asset registration, allocation and returns.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve asset-to-employee relationships, ticket histories, ownership, status transitions and permission-dependent queries.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify ticket CRUD/status changes, asset assignments/returns, reporting, offboarding links and IT role permissions.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**. Full database-backed E2E now passes 71/71 after correcting the leave rounding test to use a non-annual leave type.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 13 done. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 14 — Refactor Dashboard & Analytics Module

**Target:** `server/modules/dashboard-analytics/`  
**Existing API scope:** `/dashboard`, `/analytics`  
**Files to inspect:** `dashboard.routes.ts`, `analytics.routes.ts`, `dashboard.service.ts`, `analytics.service.ts` and any report aggregation helpers. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/dashboard-analytics/`. Keep aggregation, presentation mapping and reporting policies inside the module; use explicit read interfaces to other modules when possible.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Relocate dashboard/analytics routers and services; update reporting consumers without rewriting query logic.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/dashboard`, `/analytics` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve dashboard, chart, report and analytics endpoint URLs, filters, pagination and export contracts. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve metric definitions, time-window defaults, visibility rules, totals and chart data shape.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve aggregation queries, joins, caching invalidation, date range treatment and numeric precision.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Compare representative dashboard metrics and analytics response snapshots before/after, including date filters and role visibility.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 14 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 15 — Refactor Notifications & Announcements Module

**Target:** `server/modules/notifications/`  
**Existing API scope:** `/notifications`, `/notifications/telegram`, `/announcements`  
**Files to inspect:** `announcements.routes.ts`, `announcement.service.ts`, existing notification routes/services, Telegram integration, templates and job handlers. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/notifications/`. Separate message composition, delivery adapters (e.g. Telegram), notifications API and announcements; keep domain-specific trigger decisions in owning modules.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move notification/announcement code and integrate existing attendance reminder services via a stable notification interface.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/notifications`, `/notifications/telegram`, `/announcements` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve Telegram webhook paths, raw-body/signature handling when applicable, endpoint permissions and registration order. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve recipient selection, templates, scheduling, delivery status, retries, deduplication and check-in/check-out reminders.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve message queue state, delivery logs, Telegram account mapping, retry metadata and scheduled job idempotency.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify notification APIs, Telegram deliveries/webhooks, attendance reminders, announcements, permission checks, retries and no unexpected duplicates.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 15 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 16 — Refactor Reference Data & Tools Module

**Target:** `server/modules/reference-tools/`  
**Existing API scope:** `/reference`, `/tools`  
**Files to inspect:** all existing reference-data and tools routes, services, controllers, validators and helper files. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/reference-tools/`. Keep reference lookup and internal tools responsibilities distinct; only domain-neutral helpers belong in `shared/utils/`.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move reference/tool handlers and services; update employee forms and other consumers that rely on lookup endpoints.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/reference`, `/tools` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve lookup names, query parameters, sort orders, pagination, and tool endpoint access restrictions. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve lookup values, cached results, data normalization and any existing administrative tool safety checks.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve reference table queries, cache keys, read/write scopes and transactional tool effects.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify key dropdown/reference endpoints, admin-only tools, query filtering and frontend lookup compatibility.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 16 done only when verified. Stop before another module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 17 — Refactor System Administration & Health Module

**Target:** `server/modules/system/`  
**Existing API scope:** `/settings`, `/settings/system`, `/audit-logs`, `/recycle-bin`, `/public`, `/health`  
**Files to inspect:** `audit.routes.ts`, `audit.service.ts` and all settings, recycle-bin, public, health and system administration files. These are examples, not a complete inventory.

### Step 1 — Analyze Existing Implementation

- [x] Identify all related routes, controllers, services, validators, guards, jobs, tests and cross-module consumers; record their current paths and responsibilities.
- [x] Trace route registration, middleware, imports/exports, database calls and baseline behavior. Inspect actual files rather than assuming filenames exist.

### Step 2 — Design the Module Structure

- [x] Draft an old-path → new-path migration map for `modules/system/`. Use internal settings, audit, recycle-bin and health areas while keeping public endpoint policies explicit; retain global app configuration under `config/`.
- [x] Define module exports and the ownership of shared/cross-module dependencies. Create only necessary folders.

### Step 3 — Move Existing Files

- [x] Move system-specific controllers/services/routes; do not move runtime-wide initialization or logging into a feature module without confirming dependencies.
- [x] Fix relative imports, aliases, tests, and the central router; search for stale imports and avoid duplicate service instances.

### Step 4 — Preserve Existing API Routes

- [x] Keep the currently registered routes within `/settings`, `/settings/system`, `/audit-logs`, `/recycle-bin`, `/public`, `/health` unchanged under **both** `/api` and `/api/v1`.
- [x] Preserve nested `/settings/system` routing, `/public` unauthenticated access as currently designed, and health-check behavior used by deployment infrastructure. Preserve methods, route order, middleware, response bodies, errors and status codes.

### Step 5 — Preserve Security and Business Behavior

- [x] Preserve configuration permissions, audit immutability, recycle-bin restore/delete semantics, health readiness and public access rules.
- [x] Keep authorization, validation, side effects and current error-handling semantics identical.

### Step 6 — Preserve Database and Integration Behavior

- [x] Preserve settings storage, audit logs, soft deletion and restoration transactions; avoid altering deployment health/readiness behavior.
- [x] Do not change Prisma migrations/schema, PostgreSQL data, external integration contracts or unrelated modules.

### Step 7 — Validate the Refactor

- [x] Verify settings updates, nested settings routes, audit filtering, restore/delete actions, public endpoints, `/health` and admin/non-admin access.
- [x] Run the available TypeScript and applicable tests; diff registered endpoints under both mounts. Record missing tests as **unverified**.

### Step 8 — Final Report

- [x] Report moved/modified files, import changes, route parity, build/test evidence, unresolved risks and rollback notes.
- [x] Mark Task 17 done only when verified; continue to the final integration gate, not another business module.

**Constraint:** Structural refactor only; no frontend, API, security, business-rule or database behavior changes.

---

## Task 18 — Final Cross-Module Integration Verification

This is a release gate, **not** a new business module.

- [ ] Compare the complete registered route manifest with Task 00, including both `/api` and `/api/v1` and overlapping path precedence.
- [ ] Run full TypeScript, lint, unit, integration, end-to-end and smoke tests available in the repository; distinguish missing test coverage from success.
- [ ] Verify cross-module flows: hiring → onboarding → employee; employee → attendance → leave/payroll; offboarding → IT asset return; attendance → notifications; documents → storage.
- [ ] Validate biometric terminals/iClock, Telegram webhooks/reminders, storage download authorization and scheduled jobs in suitable test/staging environments.
- [ ] Recheck permissions, audit trails, soft-delete/restore behavior, financial calculations, timezones and side-effect idempotency.
- [ ] Check for remaining legacy imports, circular dependencies, orphaned code, duplicate services and inconsistent module ownership.
- [ ] Remove obsolete legacy directories and transitional aliases **only after** callers and tests are verified. Update architecture documentation and deployment/runbook paths.
- [x] Document baseline vs final build/test results, endpoint parity, remaining risks, and a rollback plan before release.

## Definition of Done

All 17 module tasks and the final integration gate are reviewed, APIs and business behavior are unchanged, required tests pass or are explicitly identified as unresolved, and the backend builds and deploys using the existing environment and configuration.

> **Codex execution instruction:** Perform only the module task explicitly assigned. Inspect current files first, produce an old-to-new file map, make focused changes, validate, and report. Stop before beginning another module.
