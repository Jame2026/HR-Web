# HRM System Project Memory

## Purpose and User Preferences

- Maintain detailed, durable project knowledge so a different agent can continue work without reading the conversation.
- Record project goals, decisions, exact file changes, commands, verification evidence, failures, blockers, and next actions as work happens.
- Work in the `hrmsystem` project only unless the user explicitly changes scope.
- Do not guess at SonarQube fixes. Obtain actual rule messages and locations before editing.
- Preserve unrelated user and agent changes. Do not revert or overwrite work merely to simplify a task.
- Never store passwords, tokens, credentials, private keys, or sensitive employee or HR data.
- Historical entries are evidence of earlier work, not proof of the current repository state. Verify files and git state before continuing.

## Project Identity and Architecture

### Repository and environment

- Local root: `C:/Users/Admin/Desktop/Working Project/hrmsystem`.
- GitHub remote: `https://github.com/OPSSolution/hrmsystem.git`.
- Platform: Windows with Git Bash for shell commands.
- Runtime requirement from package manifests: Node.js 20 or newer.
- The repository is an npm workspaces monorepo with `frontend` and `backend` workspaces.

### Frontend

- Manifest: `frontend/package.json`.
- Main stack: React 19, TypeScript, Vite 6, Redux Toolkit, React Redux, React Router, Tailwind CSS, Zod, i18next, and Recharts.
- Common commands:
  - Development: `npm run dev:frontend` from the root or `npm run dev` from `frontend/`.
  - Build: `npm run build:frontend` from the root or `npm run build` from `frontend/`.
  - Lint: `npm run lint` from the root or `frontend/`.
  - Type check: `npm run type:client` from the root or `npm run type-check` from `frontend/`.

### Backend

- Manifest: `backend/package.json`.
- Main stack: TypeScript, Express 5, Prisma 6, Zod, Jest 30, and Supertest.
- Common commands:
  - Development: `npm run dev:backend` from the root or `npm run dev` from `backend/`.
  - Build: `npm run build:backend` from the root or `npm run build` from `backend/`.
  - Type check: `npm run type:server` from the root or `npm run type-check` from `backend/`.
  - Employee tests: `npm run test:employees` from `backend/`.
  - HTTP tests: `npm run test:http` from `backend/`.

### Whole-project commands

- Run both development applications: `npm run dev`.
- Build both workspaces: `npm run build`.
- Type-check both workspaces: `npm run type:all`.
- Frontend Playwright tests: `npm run test:e2e:frontend`.

## Business Domain Catalog

### How to interpret this catalog

- This is a source-code inventory of implemented business capabilities, not a claim that every workflow is currently production-verified.
- Current route ownership comes from `backend/routes/index.ts` and the module route files. Historical verification evidence comes from `backend/docs/task01/README.md` through `task18/README.md`; those suites were not rerun while building this catalog.
- The same Express router is mounted under both `/api` and `/api/v1`. General rate limiting applies centrally, and protected modules use authentication, module permissions, ownership, and global or branch scope as configured.
- Frontend feature areas under `frontend/src/features/` broadly mirror these domains, including self-service attendance and leave, biometric devices, organization, recruitment, payroll, reports, and administration.

### 1. Authentication, accounts, and access control

- Source: `backend/modules/auth/`; mounts: `/auth` and nested `/auth/admin`.
- Account workflows: login, refresh-token rotation, logout, current-user read/update, password change, forgot/reset password, administrative password-reset requests, reset preview/status, and OTP send/verify.
- WebAuthn registration and authentication routes exist for passkey-style credentials.
- Administration: list accounts, invite users, create phone-based users, manage role assignments, inspect the caller's role, CRUD app roles, list assignments, and process password-reset requests.
- Access model: users and sessions connect to role definitions and employee identities. Roles carry module access and global or branch scope; downstream modules reuse these policies rather than defining isolated authentication.
- Security behavior visible in routes/services: validation, login and OTP/reset rate limits, session revocation, role and privilege checks, and protected administrative operations.

### 2. Organization and company structure

- Source: `backend/modules/organization/`; mount: `/organization`.
- Maintains branches, departments, divisions, positions, employee types, employee levels, contract types, job statuses, work sites, and Unity app access.
- Supports representative CRUD, position bulk import/delete, department parent relationships, branch and work-site schedules, automatic checkout settings, default work sites, and application-access grants/revocation.
- Branch and department data feeds employee records, attendance, reporting, and access scoping. Organization routes include branch-aware authorization and representative hierarchy protections such as self-parent rejection.

### 3. Employee records and self-service profiles

- Source: `backend/modules/employees/`; mount: `/employees`.
- Employee administration: list/search/paginate, directory and metadata, create, batch import up to 500 rows, read profiles, update permitted fields, change status, soft-delete in bulk, and run duplicate checks.
- Profile support: current employee profile data, profile relations, manager names, approval options, employee assets and asset catalog, and the employee shift reader mounted through attendance/reference routes.
- Configuration: employee field settings, general employee settings, field visibility, and rate-item CRUD.
- Business controls: self-service users can update permitted personal fields but not protected pay/job fields; manager updates depend on employee scope and separate payroll permission. Salary and national-ID visibility are restricted. Soft deletes, audit writes, and transaction rollback paths are represented in the services/tests.
- Primary data: `employees`, `employee_settings`, `employee_field_settings`, and `employee_rate_items` in `backend/prisma/schema.prisma`.

### 4. Employee relations, performance, training, and complaints

- Source: `backend/modules/employee-relations/`; mount: `/hr`.
- Employee movements: current movement records, read-only legacy movements, and configurable change-status types.
- Exits: employee exit records plus exit types and exit-reason reference data.
- Training: courses and employee enrollments; employees can enroll themselves and update their own progress.
- Discipline: disciplinary records and warning types.
- Performance: goals and reviews, with employee/reviewer relationships and limited self-update fields such as goal progress.
- Complaints and suggestions: dedicated confidential list/create/update/delete handlers rather than generic open CRUD.
- Meeting-room routes are mounted through this router as well as their owning meetings/training module.

### 5. Onboarding and offboarding lifecycle

- Source: `backend/modules/employee-lifecycle/`; mounts: `/onboarding` and `/offboarding`.
- Onboarding starts from a candidate hire handoff, creates or updates the employee, and creates onboarding request, document, and checklist-task records.
- Supports onboarding requirements read/write, request activity/audit history, candidate files, request CRUD, document upload/status fields, and checklist completion.
- New hires can upload their own documents and complete their own checklist tasks within the configured ownership rules.
- Offboarding maintains requests and tasks, including asset-clearance workflows. Delete is disabled for these records because the schema has no corresponding soft-delete column.
- The current offboarding API updates request status through the scoped record route; it does not expose a distinct approval endpoint.

### 6. Recruitment and hiring

- Source: `backend/modules/recruitment/`; mount: `/recruitment`.
- Jobs: create/list/update, status changes, deletion, and job-description template management.
- Hiring requests: CRUD, assignment, and decision workflows.
- Candidates: search/list/detail/create/delete, profile/rating/resume/document updates, applications, approvals, stage transitions, evaluations, interviews, and interview feedback.
- Offers and contracts: offer CRUD, decisions, restore/delete; employment-contract CRUD and advancement. Contracts are recruitment-owned because they connect candidates and offers.
- Hiring support: hire-data lookup, candidate-document transfer, and candidate-to-onboarding/employee handoff.
- Primary data includes candidates, applications, approvals, interviews, job postings, hiring requests, offer letters, and employment contracts.

### 7. Attendance, schedules, time, and biometric terminals

- Source: `backend/modules/attendance/`; mounts include `/attendance`, `/holidays`, `/terminal`, `/working-outside`, `/iclock`, and attendance-owned reference routes.
- Web attendance: check-in/out, current work-site and geofence state, attendance-record create/edit/delete, auto-checkout updates, employee record queries, and time-log create/read.
- Scheduling: shift CRUD, employee assignments, copy-week and bulk-delete operations, schedule templates, template assignments, schedule matrix, and personal schedule/shift reads.
- Time adjustments: time-request list/create/approve/reject/delete and overtime list/create/status/delete.
- Holidays: holiday and holiday-type CRUD, default type creation, synchronization, copy-year, employee counts, and year deletion.
- Working outside: request list/create/delete, check-in/out, and attendance synchronization. This is separate from the missions feature even though they share related business data.
- Biometric and terminal operations: ZKTeco/ADMS handshake and push callbacks, device commands, raw punch processing, terminal dashboard, locations, devices, employee synchronization, device identifications, and employee biometric-PIN mapping.
- Attendance reminders and notification delivery are integrated, while scheduling/reminder ownership remains in attendance.

### 8. Leave, holidays, entitlements, and approvals

- Source: `backend/modules/leave/`; mounts: `/leaves`, `/leave`, and leave-settings routes under `/reference`.
- Employee/team workflows: apply, calculate, list personal/team requests, create, cancel, delete, bulk delete, bulk approve, decision-state reads, and approval decisions.
- Configuration: leave types, leave-type policies, entitlement rules, approval flows, approval groups, and HR-reviewer settings.
- Approval behavior documented in the implementation/tests: scoped policies, sequential multi-stage reviewers, self-approval rejection, persisted decision events, and idempotency-key replay.
- Annual leave calculation supports fractional daily/hourly/half-day requests using the employee's assigned shift and working minutes divided by 480. Weekend days count when scheduled. Historical documentation states public holidays follow the assigned shift and are not automatically excluded unless separately configured.
- Leave approval does not write attendance rows in the documented workflow; its attendance cross-effect is cache invalidation. Do not assume approval directly creates attendance records.

### 9. Missions

- Source: `backend/modules/missions/`; mount: `/missions`.
- Supports mission types, creation context, mission CRUD, comments, and scheduled-task submission.
- Uses shared authentication/access control and connects to employee, attendance, and notification behavior through existing owners.
- The standalone generic `/tasks` feature was removed; do not confuse current missions with a separate task-management module.

### 10. Payroll, finance, benefits, and work logs

- Source: `backend/modules/payroll-finance/`; mounts: `/payroll`, `/finance`, `/benefits`, and `/work-logs`.
- Payroll: employee-owned payroll records, branch payroll policies, payroll runs, and payroll approvals. Run status and approval fields require the separate `payroll-approval` module where configured.
- Finance: branch-scoped expense records with soft deletion and branch finance policies; policy deletion is disabled.
- Benefits: benefit plans and employee enrollments. Plans support public read within the authenticated route configuration; employees can self-enroll and update permitted enrollment status fields.
- Work logs: self-service activity logs with employee ownership, self-create, selected editable fields, soft deletion, and date/employee filtering.
- Important boundary: these routes delegate to shared record routers. The API slice does not contain a dedicated payroll-calculation service, so do not claim a complete payroll totals, deduction, payslip, or posting engine based only on these CRUD routes.

### 11. Meeting rooms and training logistics

- Source: `backend/modules/meetings-training/`; routes are mounted under `/hr` through employee relations and at the central API level.
- Meeting rooms: room CRUD, booking list/create/update, conflict rejection, idempotency keys, cancellation, and booking decisions.
- Training logistics: room lookup, course attendee lookup, room schedules, and assigning/removing a course room booking.
- Course and enrollment business records remain in employee relations; this module owns room and scheduling logistics.

### 12. IT tickets, assets, and reporting

- Source: `backend/modules/it-management/`; mounts: `/it/tickets`, `/it/assets`, and `/it/management-data`.
- Tickets: create, status updates including resolution behavior, and soft deletion.
- Assets: create/update/delete and assignment by tags; branch isolation and employee asset visibility connect with employee profiles.
- Management reporting: branch-scoped IT data with global/module access checks.
- Offboarding integrates with IT asset clearance through lifecycle tasks.

### 13. Documents and object storage

- Source: `backend/modules/documents-storage/`; mounts: `/storage`, `/documents`, and `/document-folders`.
- Storage: signed upload/download URL generation and object deletion through an S3-compatible adapter.
- Access guards cover employee, candidate, avatar, working-outside, onboarding, and employment-contract objects; tests include traversal rejection and ownership checks.
- Documents: metadata CRUD and download tracking. Folders support hierarchy and deletion protections.
- Live object-store delivery is environment-dependent and was not verified in the historical module documentation; do not treat signed-route tests as proof of a working external S3 service.

### 14. Notifications, announcements, and Telegram

- Source: `backend/modules/notifications/`; mounts: `/notifications`, `/notifications/telegram`, and `/announcements`.
- Notifications: create/list, mark one or many read, delete many, and register FCM tokens.
- Announcements: branch/personal visibility, urgent list, create/update/delete, pinning, view counts, and acknowledgements.
- Telegram: webhook, enabled/configuration response, and send fallback. Attendance reminders use notification delivery with deduplication/idempotency behavior.
- Live Telegram network delivery and complete schedule-driven retry processing remain external-integration verification concerns.

### 15. Dashboards, analytics, and reports

- Source: `backend/modules/dashboard-analytics/`; mounts: `/dashboard` and `/analytics`.
- Dashboards: self-service and company views.
- Reports: filter metadata plus attendance, expenses, candidates, leaves, payroll, headcount, onboarding, onboarding tasks, work logs, and branch analytics.
- Reporting implements branch-scoped filtering and invalid-date validation. Historical tests verified representative shapes and headcount filtering, not every live aggregation.

### 16. Reference data and tools

- Source: `backend/modules/reference-tools/`; mounts: `/reference` and `/tools`.
- Reference lookups: branches, work locations, departments, positions, employee types/levels, contract types, job statuses, divisions, leave types, approval flows/groups, holidays, shifts, biometric devices, and current role/branch information.
- Supports selected schedule/profile updates, work-location administration, leave approval configuration, HR-reviewer settings, and user-ID resolution.
- Many lookup routes use cached responses; mutation workflows must consider cache invalidation.
- Tools: list tools, grant assignments, revoke assignments, and change tool status with module access checks.

### 17. System administration, audit, public API, and health

- Source: `backend/modules/system/`; mounts include `/settings`, `/settings/system`, `/audit-logs`, `/recycle-bin`, `/public`, and `/health`.
- Public API: company information and contact submission.
- Health: root and API health/readiness probes, including database readiness.
- System settings: company-wide settings reads/writes with secret masking and permission checks.
- Infrastructure: SMTP test/invite, Redis/cache status, toggle, clear, benchmark, configuration read/update, and connection testing.
- Audit: create/list audit records with visibility controls.
- Recycle bin: list soft-deleted records and restore or purge supported registered entities.

### Cross-module business flows

- Recruitment to employment: job/hiring request → candidate/application/interview/approval → offer/contract → candidate hire handoff → employee and onboarding request/documents/checklist.
- Employee daily work: organization assignment and schedule → web/biometric/working-outside attendance → time requests/overtime → dashboards and reports.
- Leave: employee request and server calculation → scoped sequential approval and decision history → list/balance visibility and cache invalidation.
- Lifecycle asset return: offboarding request → offboarding tasks → IT asset-clearance completion.
- Company communication: notifications/announcements and Telegram/FCM delivery consume branch, user, and employee context.
- Governance: authenticated module/branch/owner permissions, validation, audit history, soft deletion, and recycle-bin behavior cut across domains.

### Business verification limitations

- Source presence confirms registered capabilities, not current production correctness.
- Historical Task 18 documentation recorded broad HTTP/unit/E2E success, but its final integration gate remained incomplete because dedicated database suites and full parity evidence were unavailable.
- External SMTP, Telegram, FCM, S3, biometric hardware, and schedule-driven jobs require environment-specific verification.
- The complete employee-to-attendance-to-leave/payroll chain and full financial precision/permission/idempotency matrix were not established by the historical documentation.
- Current uncommitted leave and meeting-room changes may alter behavior; inspect current diffs before relying on historical verification.

## Installed Skills and Usage

Project skills are stored under `.agents/skills/` and use `/skill:<name>` in Kimi Code:

- `ui-generator`: Generate or refine UI using existing project conventions.
- `code-analyzer`: Trace architecture, behavior, dependencies, and impact without editing by default.
- `code-reviewer`: Review changes with severity-ordered, evidence-based findings.
- `live-coding`: Implement changes in small verified iterations with optional live preview.
- `sonarqube-fixer`: Retrieve actual findings, fix root causes, run checks, and avoid suppressing legitimate issues.
- `memory`: Maintain this detailed project knowledge base.

If newly installed skills do not appear in the interactive slash menu, run `/reload` while Kimi is idle. `/reload-tui` alone does not refresh skills.

## Detailed Work Log

### Project skill installation

- Created `ui-generator`, `code-analyzer`, `code-reviewer`, and `live-coding` as user skills, then moved them into this repository's `.agents/skills/` directory at the user's request.
- Added `sonarqube-fixer` for evidence-based SonarQube remediation.
- Added `memory`, initially as a short preference store and then expanded it into this detailed project handoff after user feedback.
- These skills have appeared in Kimi's project skill catalog. A stale interactive menu may require `/reload`.

### Employee HTTP test SonarQube remediation

Target file:

`backend/modules/employees/tests/employee.http.test.mjs`

Actual server findings retrieved:

- Four open `javascript:S2699` blocker findings.
- Message: `Add at least one assertion to this test case.`
- Affected cases:
  - `duplicate employee code returns conflict`
  - `creation rejects malformed data and unauthorized callers`
  - `manager updates require employee scope and separate payroll permission`
  - `protected fields, self-manager references and missing records are rejected`

Changes made:

- Replaced status-only Supertest `.expect(...)` chains in those four cases with explicit Jest assertions on `response.status`.
- Preserved the expected HTTP statuses and existing test behavior.
- No suppression or SonarQube rule disabling was added.

Focused verification command:

```bash
npm run test:employees -- --runTestsByPath modules/employees/tests/employee.http.test.mjs --testNamePattern="duplicate employee code returns conflict|creation rejects malformed data and unauthorized callers|manager updates require employee scope and separate payroll permission|protected fields, self-manager references and missing records are rejected"
```

Focused result:

- 8 passed across `/api` and `/api/v1`.
- 52 unrelated cases skipped by the name filter.

Full-file verification command:

```bash
npm run test:employees -- --runTestsByPath modules/employees/tests/employee.http.test.mjs
```

Full-file result at that time:

- 58 passed and 2 failed.
- Both failures were the unchanged `creates an employee using legacy field aliases` assertion near line 46.
- Expected role was `STAFF`; received role was `Staff`.
- That unrelated assertion was intentionally not changed during the SonarQube task.

SonarQube verification limitation:

- `sonar-scanner` was not installed.
- No new server analysis was run, so the four findings were not claimed as closed on the server.
- The current git status no longer shows this test file as modified. Another process may have committed, reverted, or otherwise changed the earlier edit. Inspect the current file before repeating or relying on this work.

### Booking helper SonarQube verification

Target file:

`backend/modules/meetings-training/shared/booking-helpers.ts`

- Server finding: `typescript:S4624`, major severity, `Refactor this code to not use nested template literals.`
- The current worktree already contained the fix before this task edited anything: `timeDate` extracts the optional seconds suffix into a `time` variable and uses one template literal for the date.
- The pre-existing diff was preserved; no duplicate source edit was made.
- Verification passed: `npm run test:http -- --runTestsByPath modules/meetings-training/tests/meetings-training.http.test.mjs` reported 20/20 tests passed.
- Verification passed: `npm run type-check` from `backend/` completed successfully.
- No new SonarQube analysis was run, so the server finding remains unconfirmed as closed until the next scan.

### Missions controller SonarQube remediation

Target file:

`backend/modules/missions/missions/controllers/missions.controller.ts`

- Server finding: `typescript:S2933`, major severity, `Mark this member as readonly.`
- Read the full SonarQube rule description. It requires fields assigned only in the constructor to be marked `readonly` so their intended immutable use is explicit.
- Changed the constructor parameter from `private service` to `private readonly service`; no runtime behavior or public contract changed.
- A local-screenshot scan then showed nine `typescript:S1874` deprecation diagnostics not present in the stale server result: three chained UUID validators, two chained date validators, one `ZodIssueCode` use, and three `error.flatten()` calls.
- Replaced them with `z.uuid()`, `z.iso.date()`, the `'custom'` issue-code literal, and `z.flattenError(...)`, matching Zod's deprecation messages and existing project usage.
- Verification passed after the fixes: `npm run test:http -- --runTestsByPath modules/missions/tests/missions.http.test.mjs` reported 2/2 tests passed.
- Verification passed: `npm run type-check` from `backend/` completed successfully.
- The file no longer appeared in a later git-diff snapshot, so verify its current content before relying on the historical edit. No new SonarQube analysis was run; server closure awaits the next scan.

### Announcement controller SonarQube remediation

Target file:

`backend/modules/notifications/announcements/controllers/announcement.controller.ts`

- Server finding: `typescript:S2933` for the constructor-only service field. Read the full rule description and marked the field `private readonly`.
- Read the full `typescript:S1874` deprecated-API rule description and checked Zod's installed deprecation annotations.
- Replaced two `z.string().uuid()` calls with `z.uuid()` and two `error.flatten()` calls with `z.flattenError(...)`.
- Verification passed: `npm run test:http -- --runTestsByPath modules/notifications/tests/notifications.http.test.mjs` reported 40/40 tests passed.
- Verification passed: `npm run type-check` from `backend/` completed successfully.
- A targeted source scan found no remaining chained UUID validators, deprecated `error.flatten()` calls, or non-readonly constructor service pattern in this file.
- No new SonarQube analysis was run, so server closure awaits the next scan.

### Organization work-sites route SonarQube remediation

Target file:

`backend/modules/organization/routes/organization-work-sites.routes.ts`

- Read the full `typescript:S3358` rule description. Replaced two nested ternary sort callbacks with a shared `compareText` function using explicit `if` statements, preserving lexicographic ordering.
- Read the full `typescript:S6551` rule description. Added an explicit string/type check for the stored auto-checkout setting before using it in string operations, with the existing `18:00:00` fallback preserved.
- Applied `typescript:S1874` using Zod's installed deprecation guidance: `z.uuid()`, `z.email()`, `z.url()`, and `z.flattenError(...)`.
- Preserved email and website trimming by piping the trimmed string schema into the modern format validators rather than dropping normalization.
- Verification passed: `npm run type-check` from `backend/`.
- Full `npm run test:http` result: 366 passed and 5 unrelated failed across 371 tests. Failures were two employee role-case assertions (`STAFF` versus `Staff`), one biometric duplicate-upsert count, and two recycle-bin audit-action assertions (`updated` versus expected `restored`). These files were not changed by this task.
- A targeted source scan found none of the deprecated Zod patterns or nested sort ternaries remaining. No new SonarQube analysis was run, so server closure awaits the next scan.

### Recruitment controllers SonarQube remediation

Scope: seven unique controllers under `backend/modules/recruitment/controllers/`; the duplicated `hiring-request.controller.ts` request was handled once.

- Read full SonarQube descriptions for `typescript:S2681` (multiline blocks and misleading control flow), `typescript:S2933` (constructor-only fields should be readonly), and `typescript:S1874` (replace deprecated APIs using library guidance).
- `candidate-interview.controller.ts`: replaced 11 chained UUID validators with `z.uuid()` and three chained datetime validators with `z.iso.datetime()`.
- `candidate.controller.ts`: replaced 19 chained UUID validators, three `error.flatten()` calls, and one chained email validator; reformatted `getApprovalContext` into a normal multiline `try` block so the job-ID guard cannot be misread as covering later statements.
- `employment-contract.controller.ts`: replaced four deprecated `error.flatten()` calls with `z.flattenError(...)`.
- `hire-data.controller.ts`: replaced the branch UUID validator with `z.uuid()`.
- `hiring-request.controller.ts`: replaced the ID schema with `z.uuid()` and four deprecated error-flattening calls with `z.flattenError(...)`.
- `recruitment-job.controller.ts`: marked the service field readonly, modernized UUID/error handling, and removed two deprecated `z.number().finite()` calls because Zod 4 rejects non-finite numbers by default.
- `recruitment-template.controller.ts`: marked the service field readonly and modernized UUID/error handling.
- Verification passed: backend `npm run type-check`.
- Verification passed: recruitment and candidate-interview HTTP suites, 9/9 tests across two suites.
- `git diff --check -- backend/modules/recruitment/controllers` passed. Review found only the intended controller changes.
- Other recruitment service edits and `candidate-interview.http.test.mjs` already present in the worktree were preserved rather than overwritten.
- No new SonarQube analysis was run, so server closure awaits the next scan.

### Offer-letter controller SonarQube remediation

Target file:

`backend/modules/recruitment/controllers/offer-letter.controller.ts`

- The server analysis had no open entry for this file, but the current source contained five `typescript:S1874` deprecations.
- Using the previously read full rule description and Zod guidance, replaced the chained UUID validator with `z.uuid()` and four `error.flatten()` calls with `z.flattenError(...)`.
- Verification passed: recruitment and candidate-interview HTTP suites reported 9/9 tests passed.
- Verification passed: backend `npm run type-check` and `git diff --check` for the file.
- A targeted source scan found no chained UUID validator or deprecated error-flattening call remaining. No new SonarQube analysis was run.

### Reference controller SonarQube remediation

Target file:

`backend/modules/reference-tools/reference/controllers/reference.controller.ts`

- Read full rule descriptions for `typescript:S3863`, `typescript:S2681`, and `typescript:S7773`; applied the previously read `typescript:S1874` guidance to local Zod deprecations.
- Merged the two `http-error.js` imports into one `ForbiddenError, ValidationError` import.
- Reformatted `deleteJobStatus` into a clear multiline `try` block so the ID guard is visually separate from subsequent unconditional statements.
- Replaced global `parseInt` with `Number.parseInt`, preserving the radix-10 behavior.
- Replaced 12 chained Zod UUID validators with `z.uuid()` and three deprecated `error.flatten()` calls with `z.flattenError(...)`.
- Verification passed: reference/tools HTTP suite reported 41/41 tests passed.
- Verification passed: backend `npm run type-check` and `git diff --check` for the file.
- No new SonarQube analysis was run, so server closure awaits the next scan.

### Recycle-bin controller SonarQube remediation

Target file:

`backend/modules/system/recycle-bin/controllers/recycle-bin.controller.ts`

- Read the full `typescript:S1128` unused-import description and removed the unused `BinTable` type import.
- Applied the full `typescript:S2933` guidance by marking the constructor-only service field `private readonly`.
- Applied `typescript:S1874` to two chained UUID validators, replacing them with `z.uuid()`.
- Verification passed: backend `npm run type-check`, targeted source scan, and `git diff --check`.
- System HTTP suite result: 27 passed and 2 failed. Both failures are the previously observed audit-action mismatch expecting `restored` while the current restore path records `updated`; this task did not modify audit behavior.
- No new SonarQube analysis was run, so server closure awaits the next scan.

### Infrastructure services SonarQube remediation

Scope: five files under `backend/services/`.

- Read full rule descriptions for `typescript:S3776`, `S6606`, `S6582`, `S6647`, and `S7772`; applied previously read `S2933`, `S3358`, and `S7773` guidance.
- `cache.service.ts`: marked the `cache` and `timers` maps readonly; their contents remain mutable as required.
- `embedded-redis.service.ts`: changed the Node built-in import from `net` to `node:net`.
- `model-fields.ts`: extracted required-field validation into `requiredFieldErrors`, reducing `parseModelData` cognitive complexity without changing validation messages or required-field behavior.
- `redis.service.ts`: removed the empty constructor, used `Number.parseInt`, replaced the custom-TLS ternary with `??`, and used optional chaining for URL scheme detection.
- `smtp.service.ts`: replaced the nested secure-port ternary with an equivalent boolean expression; ports 465, 587, and 25 retain their documented TLS behavior.
- Verification passed: `node --import tsx --test tests/unit/model-fields.test.ts` reported 3/3 tests passed.
- Verification passed: backend `npm run type-check` and `git diff --check` for all five files.
- Live Redis and SMTP connections were not exercised. No new SonarQube analysis was run, so server closure awaits the next scan.

### HTTP PATCH to PUT/POST migration

- Replaced HTTP PATCH methods across backend routes, dynamic record routers, frontend callers, tests, E2E/smoke scripts, CORS, and current OpenAPI declarations.
- Mapping chosen by the user: PUT for resource updates; POST for actions such as status changes, approvals, pin/read/revoke/toggle/default operations.
- Generic record-router updates use PUT because those endpoints update resource fields rather than exposing separate action routes.
- Removed the unused `api.patch` wrapper from `frontend/src/shared/lib/apiClient.ts` and removed PATCH from supported documentation method types and route scanners.
- Regenerated `backend/docs/runtime-api-test-examples.json` with `node --import tsx scripts/export-runtime-api-examples.ts` (41 examples).
- Final source scans found no backend PATCH method declarations or frontend `api.patch`/`method: PATCH` calls. Variables named `patch` remain only as update-payload data, not HTTP methods.
- Historical route snapshots under `backend/docs/task01/`, `task02/`, and `task03/` were intentionally not rewritten because they are historical evidence.
- Verification passed: root `npm run type:all`, frontend `npm run lint`, frontend production build, and CR-at-EOL-aware `git diff --check`.
- Backend HTTP result: 386 passed and 3 unrelated failed. Failures were two employee role-case assertions and one biometric duplicate-upsert count.
- Backend unit result: 68 passed and 1 failed. The remaining failure reads obsolete `backend/routes/documents/storage.routes.ts` instead of the current module path; this predates the migration.
- The full root build reached backend Prisma generation after the frontend build, then failed because Windows could not replace the locked `query_engine-windows.dll.node`. Do not describe the full backend build as passed.

### Self-service responsive UI, attendance validation, and favicon

- Fixed the responsive CSS build by pinning `postcss-selector-parser` to `7.1.8`; version `7.2.0` produced over-escaped Tailwind selectors. Verified valid `.sm`, `.md`, and `.lg` rules in the generated CSS and real Chrome desktop/mobile computed layouts.
- Restored `MobilePresenceAttendance` below 768px in `frontend/src/features/self-service/pages/page.tsx`, while preserving `DesktopSelfServiceView` at wider widths and existing attendance/navigation behavior.
- Late check-in validation in `frontend/src/features/self-service/hooks/useCheckInMutations.ts` now runs before geolocation and focuses the existing note field with the browser-native required-field prompt. Custom red inline/toast feedback was removed at the user's request. `frontend/src/features/self-service/hooks/useClockInOutActions.ts` retains server-call trimming and validation fallback. A later UI refinement adds only a red border/ring to the reason textarea after an invalid attempt (`notesInvalid` exposed through `useCheckInData.ts` and styled in `MobilePresenceAttendance.tsx`); typing clears it, and no red alert text was restored. Focused ESLint for those three files passed. `TimeRequestDetailModal.tsx` was subsequently repaired by removing its duplicated `formatRequestedOn`/`formattedReqOn`/`requestedByName` declarations and restoring missing JSX wrappers. To satisfy `scripts/count-lines.mjs` (warning above 200 non-empty lines), its current 416-line version was split into `TimeRequestDetailContent.tsx` and `TimeRequestDetailFooter.tsx` while preserving markup and actions. Final counts: modal 180 non-empty lines, content 199, footer 78. Focused ESLint, full frontend lint, full frontend type-check, production build, and `git diff --check` all passed after the split. An authenticated SonarQube query later returned 11 findings for the modal: `S6759`, `S7773`, `S6644`, `S6848`, `S1082`, and `S1128` were already satisfied in current source, four `S6772` status-badge spacing findings were fixed with explicit JSX spaces in the modal, and the fifth `S6772` rejection-reason spacing finding was fixed in `TimeRequestDetailContent.tsx`. Frontend lint, type-check, build, and diff checks passed again. No new server analysis was uploaded, so closure is not claimed until the next scan.
- Added a properly encoded 64x64 `frontend/public/favicon.ico` from the existing brand image. `GET http://localhost:3000/favicon.ico` returns 200 `image/x-icon`, and Chrome decoded it successfully at 64x64.
- Verification passed repeatedly for frontend `npm run lint`, `npm run type-check`, and `npm run build`. `npx tsx --test modules/attendance/tests/self-attendance-reasons.test.ts` passed 1/1, covering blank late-reason rejection and trimmed reason acceptance.
- `GET /api/v1/health/ready` returned 200 with database and Redis connected. An authenticated attendance write was not performed during verification, so no attendance record was created by these checks.
- The local Vite server on port 3000 is running as background task `bash-8g8vn86s`. Unrelated attendance time-log/time-request worktree changes were preserved.

## SonarQube Connection and Unresolved Findings

### Connected configuration

`.sonarlint/connectedMode.json` contains:

- Server: `https://sonar.opssolution.tech`.
- Project key: `hrmsystem-staging`.

### API observations

- Anonymous issue access returned HTTP 401.
- Authenticated issue queries could retrieve the four employee HTTP test findings.
- Project search on this server returned only `hrmsystem-staging` for the query `hrmsystem`.
- Project key `hrmsystem` returned 404 from the branch-list endpoint.
- The user distinguishes the `hrmsystem` project from staging. This may be a server URL, display-name, project-key, or local-versus-server mismatch; it is not resolved.

### Reported findings not yet fixed

The user reports visible findings in:

- `backend/modules/employees/validators/employee.validator.ts` — user reported 12 findings.
- `backend/modules/it-management/reporting/controllers/it-management-data.controller.ts`.
- `backend/modules/leave/controllers/leave-settings-data.controller.ts`.

Server API queries returned zero open findings for each of those paths. No code changes were made to them by the SonarQube-fixer workflow because the actual local diagnostics were unavailable.

Required next step:

- Obtain the actual SonarLint diagnostics, screenshot, issue export, or correct SonarQube browser URL and project key.
- Do not infer rules or edit these files solely from the user's visible issue counts.
- Recheck the current files first because other agents or the user may already have modified them.

## Engineering Skill Setup Attempt

Skill invoked:

`/skill:setup-matt-pocock-skills`

Exploration results at that time:

- GitHub remote existed: `OPSSolution/hrmsystem`.
- No root `AGENTS.md` or `CLAUDE.md` was found.
- No root glossary, ADR files, `docs/agents` output, `.scratch` tracker, or installed `triage` skill was found.
- npm workspaces indicated that single-context or multi-context domain documentation could be considered.

Decision:

- GitHub Issues was selected as the issue tracker.

Blocker:

- The GitHub CLI (`gh`) is not installed.
- Setup stopped before writing configuration, as required by the skill.
- No tracker or domain configuration files were created by this setup attempt.

Resume conditions:

1. Install and authenticate `gh`.
2. Confirm `gh repo view OPSSolution/hrmsystem` succeeds from the repository.
3. Rerun `/skill:setup-matt-pocock-skills` and continue with domain-documentation layout and the choice of `AGENTS.md` or `CLAUDE.md`.

## Current Repository State

Latest observed `git status --short` snapshot after the self-service/favicon work:

- Self-service modifications remain in `frontend/src/features/self-service/hooks/useCheckInMutations.ts`, `frontend/src/features/self-service/hooks/useClockInOutActions.ts`, and `frontend/src/features/self-service/pages/page.tsx`.
- `frontend/public/favicon.ico` is newly created and verified.
- Numerous attendance time-log/time-request files and components are modified or untracked; these are unrelated concurrent changes and must be preserved.
- `.agents/skills/memory/` contains this project handoff.
- Earlier package override changes are no longer shown as modified in the latest targeted status check.

This is only a snapshot and may already be stale. Do not attribute or revert unrelated worktree changes. Run `git status --short` and inspect relevant diffs before making further changes.

## Outstanding Issues and Blockers

1. Resolve the mismatch between locally visible SonarLint findings and zero server API findings.
2. Fix the reported validator and controller findings only after obtaining their actual diagnostics.
3. Rerun a SonarQube analysis after installing or otherwise configuring the project's scanner; do not mark findings closed without server evidence.
4. Resume the Matt Pocock engineering-skill setup after GitHub CLI is available.
5. Verify whether the earlier employee HTTP test changes still exist and whether the unrelated `Staff` versus `STAFF` assertion remains.

## Next Agent Checklist

1. Read this memory file and the current user's latest request.
2. Run `git status --short`; inspect current diffs for every target file.
3. Verify historical claims against current source code before editing.
4. Use actual SonarQube or SonarLint messages rather than guessing from file contents.
5. Preserve unrelated changes and avoid broad refactoring unless requested.
6. Run focused checks first, then the relevant full suite when feasible.
7. Report exact test totals, failures, and anything not verified.
8. Update this memory with concrete changes, commands, results, blockers, and next steps after durable work.
