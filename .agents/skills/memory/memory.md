# HRM System Project Memory

## Purpose and User Preferences

- Maintain detailed, durable project knowledge so a different agent can continue work without reading the conversation.
- Record project goals, decisions, exact file changes, commands, verification evidence, failures, blockers, and next actions as work happens.
- Work in the `hrmsystem` project only unless the user explicitly changes scope.
- Do not guess at SonarQube fixes. Obtain actual rule messages and locations before editing.
- Preserve unrelated user and agent changes. Do not revert or overwrite work merely to simplify a task.
- Never store passwords, tokens, credentials, private keys, or sensitive employee or HR data.
- Historical entries are evidence of earlier work, not proof of the current repository state. Verify files and git state before continuing.
- CSV exports are removed across all modules at the user's request (2026-11-16). Preserve supported PDF, XLSX, Word and JSON exports. CSV imports remain supported; do not reintroduce CSV download options.
- Current corner-radius preference (2026-11-16): restore the application's original mixed corner styles; do not reintroduce a global employee/self-service/sidebar radius. `frontend/src/styles/employee-radius.css` and its import were removed, scoping attributes were removed, sidebar radius values were restored from source, and self-service uses semantic `rounded`, `rounded-lg`, `rounded-xl`, and `rounded-full` utilities. The sidebar hover-width fix remains intact.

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

### 2026-11-17: complete employee import mapping UI

- User reported incomplete 36-field UI and incorrect personal-name matches. Applied ui-generator skill; preserved unrelated authentication changes.
- ImportColumnMapper.tsx exposes all 107 reference XLSX columns across 17 sections: 106 editable data fields and No. grouping reference. Added section navigation, search, skipped-field filter, counts, sample dates and unmatched source details. Dropdowns restrict to the same section and blur on wheel.
- ImportEmployeesModal.tsx widened to max-w-7xl, improved header/footer, compact mobile steps, accessible dialog and close control. Removed hidden automatic-only sections message.
- fullFormColumns.ts derives complete section catalog from export template. fullFormRecords.ts and fullFormImport.ts apply nested remapping/skips to continuation rows. Personal NSSF number and registration identifier/date now retain separate columns.
- Read-only user workbook dry run: 107 columns matched, no unclaimed columns, one valid employee group. No actual employee writes; no sensitive values stored.
- Verification: 54 import/export tests passed, including catalog, nested remapping/skip payload, and distinct NSSF regression cases. npm run type:all and final frontend type-check passed; focused ESLint passed; Vite build passed with existing PostCSS from-option and large-chunk warnings.
- Synthetic Edge browser QA passed at 1440x1000 and 390x844: all 107 rows, 106 controls, sections/search/skip/preview, correct personal-name selections and no document overflow. Mocked reads and disabled writes; temporary QA artifacts removed. Existing Employee IDs must still be rejected, importing only new employees.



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

### Self-service payroll tab rename

- At the user's request, changed the visible self-service tab label from `My Payslips` to `My Payroll` in `frontend/src/features/self-service/constants.ts`. The existing `ui.My Payroll` English and Khmer translations are reused; payslip routes, tab ID, and export filenames remain unchanged.
- The same file already contained an unrelated removal of the `Check In/Out` tab; that concurrent change was preserved and is not part of this rename.
- Verification passed: `npm --prefix frontend run type-check` and focused ESLint for `frontend/src/features/self-service/constants.ts`.
- `npm --prefix frontend run check:i18n` remained blocked by an unrelated untranslated JSX text `NO` at `frontend/src/features/employees-hr/employees/components/EmployeesTableView.tsx:92`; that file was not changed for this task.

### Time-log heading removal

- At the user's request, removed the `Create New Time Log` page heading from `frontend/src/features/attendance-scheduling/attendance-logs/components/CreateTimeLogForm.tsx`. The nested `Manual Entry` badge was removed with the heading; breadcrumbs, description, form, and actions remain intact.
- Verification passed: frontend `npm run type-check` and focused ESLint for the changed component.

### Self-service profile badge and work-site placement

- At the user's request, updated `frontend/src/features/self-service/components/ProfileBanner.tsx` to hide the status badge only when `employee.status` is `onboarding`; other employment status badges remain available.
- Moved the work-site badge, including the `Main Office` fallback, from the branch row to the employee-name row so it appears beside the profile summary. Existing concurrent profile-banner changes were preserved.
- Verification passed: frontend `npm run type-check`, focused ESLint for `ProfileBanner.tsx`, and `git diff --check` for that file. No browser-based visual verification was performed.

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

### 2026-11-17: employee editor internal scroll-to-top button

- Added the existing shared scroll-to-top control to the full-screen add/edit employee form in `frontend/src/features/employees-hr/employees/components/AddEmployeeModal.tsx`. The form now exposes its internal scrolling element through `formScrollRef`, so the button becomes visible after 180px of form scrolling and smoothly returns that form to the top.
- Extended `frontend/src/components/ScrollToTopButton.tsx` with an optional `scrollContainerRef`. Without the prop it retains the existing window-scrolling behavior in `AppLayout`; with the prop it observes and scrolls the supplied element. Raised the control to `z-50` so it remains usable above the employee editor's `z-40` full-screen layer.
- Verification: `npm --prefix frontend run build` passed with 2,982 modules transformed. Existing nonblocking PostCSS `from` and large-chunk warnings remained. Node tests could not launch workers in the managed sandbox (`spawn EPERM`), including the focused scroll-button test; the successful production build provides TypeScript and bundling verification. No browser-based visual check was performed.

### 2026-11-17: reference-style announcement desktop layout

- Redesigned the desktop announcements page using the supplied clean table reference. `AnnouncementHeader.tsx` now has a simple Company Announcements title/subtitle and prominent Create Announcement action; `FilterBar.tsx` provides search, export, and a collapsible Filter panel containing the existing type tabs, category/priority/audience filters, clear action, and table/card switch.
- `AnnouncementTableView.tsx` now uses real announcement fields only: title with category, audience, priority, formatted published date, views, and an accessible Radix dropdown for view/copy/edit/delete. Unsupported draft start/end dates and attachments were not invented. `page.tsx` retains the composer, drawer, cards, pagination, mobile feed, permissions, and all existing callbacks while removing the desktop metric-card section. Table view and 10 rows per page are now the defaults in `useAnnouncementFilters.ts`; pagination options are 10/20/50 and its count spacing was corrected.
- Updated `tests/frontend/api-migration.spec.ts` for the Create Announcement label and `tests/frontend/database-backed.spec.ts` for the title-button table row. Added `frontend/tests/announcement-reference-layout.test.mjs` with 4 passing checks.
- Verification passed: frontend type-check, full frontend lint plus focused lint after final edits, 4/4 announcement regression tests, production build with 2,982 modules, and installed-Edge Playwright preview using mocked API data. Browser checks exercised search, clear search, priority filtering, clear filters, row actions, create modal, and screenshot inspection. The global line-count gate still reports 57 pre-existing oversized files; all files changed for this announcement layout pass the line limits.

### 2026-11-17: no-scroll responsive login, password reset, and OTP

- Updated `frontend/src/features/auth/components/AuthPageLayout.tsx` so login, forgot password, and reset password all use a shared `h-dvh` viewport with `overflow-hidden`; removed the login-only `fitViewport` distinction from `pages/login.tsx`. The language control stays in normal layout flow rather than overlapping the card.
- Added dynamic card fitting with `ResizeObserver`, window/visual-viewport resize listeners, and height-aware scaling only when content exceeds available space. Compact spacing below 700px reduces the login card's natural height on a 360x640 viewport from 546px to 497px; landscape 844x390 scaling improved from approximately 55% to 62% for readability. Content changes such as errors and longer reset states automatically re-fit without hiding controls.
- Changed the six OTP inputs in `OtpVerificationForm.tsx` from fixed-width flex children to a responsive six-column grid with `w-full min-w-0`, preserving keyboard, paste, verification, and resend behavior.
- Added `frontend/tests/auth-responsive-layout.test.mjs`; 3/3 checks pass. Frontend type-check and focused ESLint pass. Final `npm run build:client` passed with 3,002 modules and the existing nonblocking PostCSS `from` and large-chunk warnings.
- Three installed-Edge Playwright checks passed against the real routes: login at 1440x900, 390x844, 360x640, and 844x390; forgot/reset at the two short sizes; and a mocked credential-to-OTP transition at both short sizes. All assertions confirmed document width/height within the viewport and the card's top/bottom within the screen. Temporary preview files were removed.

## Current Repository State

### 2026-11-17: circular progress scroll-to-top control across all mounts

- Replaced the previous raised-square design in `frontend/src/components/ScrollToTopButton.tsx` with the user's circular reference: 56px white circular surface, centered dark upward arrow, subtle layered shadows, light track, and dark rounded progress arc. It retains the 180px reveal threshold, smooth return to top, mobile bottom-navigation clearance, keyboard focus ring, and `z-50` stacking.
- The arc reflects actual scroll progress for both window scrolling and an optional `scrollContainerRef`, using `scrollHeight - clientHeight` or document height minus viewport height. Resize events recalculate progress. The shared component applies to the main `AppLayout` and the existing internal employee-editor mount in `AddEmployeeModal.tsx`; no feature-specific duplicate was introduced.
- Updated `frontend/tests/scroll-to-top-button.test.mjs` to cover both mounts, the circular design, real progress calculations, and smooth scrolling. Verification passed: 3/3 focused tests, frontend type-check, focused ESLint for the shared control and employee editor, targeted diff checks, and final production build with 2,982 modules. Two installed-Edge Playwright preview tests passed, including actual window scrolling, arc progress, button click, return to `scrollY = 0`, and screenshot inspection. Temporary preview files were removed. Nonblocking PostCSS `from` and large-chunk build warnings remain.

### 2026-11-16: Change Statuses selection checkboxes removed

- Removed the header select-all checkbox and every row checkbox from the Change Statuses table in `frontend/src/features/employees-hr/status-changes/components/MovementsTableView.tsx` and `MovementsTableRow.tsx`.
- Removed the related selection state, bulk-delete action bar, bulk-delete filter action, and unused bulk-deletion imports/wiring from `frontend/src/features/employees-hr/status-changes/page.tsx` and `MovementsFilterBar.tsx`. Individual row view, edit, and delete actions remain available.
- Updated the loading skeleton from 21 to 20 columns so its cells remain aligned with the checkbox-free table.
- Added `frontend/tests/change-status-table-selection.test.mjs` to prevent the selection UI and dead bulk-action wiring from returning while confirming the row action menu remains.
- The user then requested a more readable table scale. `MovementsTableView.tsx`, `MovementsTableRow.tsx`, and `MovementsTableRowMenu.tsx` now use a 2000px scrollable minimum width, 14px header/row text, larger horizontal and vertical cell padding, 32px employee avatars, larger status badges, and a 32px-high row-action trigger. The loading skeleton matches the larger dimensions.
- Verification passed after the sizing update: focused ESLint (3 table TSX files), `npm run type-check`, and `node --test tests/change-status-table-selection.test.mjs` (3/3). Live browser preview was unavailable because no browser or native computer-use surface was connected.

### 2026-11-16: Change Statuses header action enlarged

- At the user's request, promoted the top-right `Change Statuses` dropdown trigger in `frontend/src/features/employees-hr/status-changes/components/MovementsHeader.tsx` to the shared large primary-button size: 44px high, at least 12.5rem/200px wide, 24px horizontal padding, and 14px semibold text. Filter-toolbar controls remain at their standard 36px size, preserving clear action hierarchy.
- Re-anchored the dropdown from the obsolete fixed `top-8` offset to `top-full mt-2`, so it follows the enlarged button's actual height without overlap. Added `frontend/tests/movements-header.test.mjs`. Verification passed: frontend type-check, focused ESLint, 2/2 regression tests, and targeted `git diff --check`.

### 2026-11-16: Employee Directory filter layout promoted to shared global pattern

- Added `frontend/src/shared/components/ui/filter-toolbar.tsx` as the reusable global filter layout. It owns the responsive search/action row, quick-filter row, and optional bordered advanced-filter row, with stable `data-ui` markers. Refactored `frontend/src/features/employees-hr/employees/components/EmployeesFilterBar.tsx` to consume it without changing employee filter behavior.
- Migrated `frontend/src/features/employees-hr/status-changes/components/MovementsFilterBar.tsx` to the same structure: search plus Filter/Import/Export actions, Status/Show Salary/Clear Filters quick controls, and a collapsible advanced area for organization, date, contract type, and job status filters. Existing filter callbacks, bulk delete, import, export, salary visibility, and movement-specific date picker behavior remain connected.
- Standardized the Change Statuses export and date-filter triggers to the Employee Directory's 36px `rounded-md` control shape in `MovementsExportMenu.tsx` and `filters/MovementsDateRangeFilter.tsx`. Added `frontend/tests/global-filter-toolbar.test.mjs`; the current suite passed 4/4. Frontend type-check, focused ESLint, and targeted `git diff --check` passed. A temporary Edge preview confirmed a horizontal desktop row, stacked mobile layout, functional advanced toggle, and no horizontal overflow; preview files/server were removed.

### 2026-11-16: transient role-refresh failures no longer restrict access

- Investigated the reported `/change-statuses` edit-form mouse-exit failure. The form has no mouse-leave authorization logic. `ProtectedRoute.tsx` shows Access Restricted when `usePermissions()` returns a null role, and the 30-second background role refresh previously cleared the cached role before fetching and converted any `/reference/my-role` or current-employee lookup exception into a confirmed null role. This made a transient refresh failure capable of replacing the page independently of mouse movement; the exact browser incident was not live-reproduced.
- Updated `frontend/src/features/auth/hooks/usePermissions.ts`: background polling now calls `fetchUserRole(user, true)` without first discarding the last confirmed role. Refresh errors retain that cached role only when it belongs to the current user and has already resolved. Successful responses still replace or revoke the role, including inactive/terminated employee and invalid-branch checks. Initial unresolved failures retain the existing restricted behavior.
- Added `frontend/tests/permissions-refresh.test.mjs`, exercising the real hook with controlled API responses and timers. Verification passed: 2/2 tests for transient-error retention and confirmed-role revocation; full frontend lint; frontend type-check; production build (2982 modules); and targeted `git diff --check`. An initial test-harness assertion ran before async setup and left a real interval active; that harness was corrected and the stopped process was replaced by the passing run. No new browser-based reproduction was performed.

### 2026-11-16: employee profile photos standardized to 50% radius

- At the user's request, standardized employee profile photos to circular `rounded-full` (50% radius) in `frontend/src/features/self-service/components/ProfileBanner.tsx`, `frontend/src/features/employees-hr/employees/components/EmployeesGridView.tsx`, and `frontend/src/features/employees-hr/employees/components/profile/ProfileHeader.tsx`. The detailed profile fallback avatar and upload-loading overlay use the same circle.
- This is a targeted avatar-shape preference only; surrounding cards, controls, badges, and the application's restored mixed corner styles remain unchanged. Employee table/detail-sidebar and `GoldFramedAvatar` photos were already circular.
- Added `frontend/tests/employee-avatar-radius.test.mjs`. Verification passed: frontend type-check, focused ESLint, 7/7 avatar/profile tests, and targeted `git diff --check`.

### 2026-11-16: searchable select options made reliably clickable

- Fixed `frontend/src/components/SearchableSelect.tsx`, which previously rendered filtered results as a controlled native `<select value="">`. Single filtered results such as Contract Type `PROBATION` could appear but fail to select reliably. Results now render as explicit `type="button"` options in an accessible listbox and call `handleSelect(option.value)` directly.
- Preserved search, outside-click close, selected-value state, empty results, and keyboard behavior. Arrow Up/Down moves between option buttons, Enter activates the focused option, and Escape closes the list and restores focus to the trigger. Because `SearchableSelect` is shared, the fix applies to Contract Type, Salary Type, and all other forms using it.
- Added `frontend/tests/searchable-select.test.mjs`. Verification passed: frontend type-check, focused ESLint, 2/2 regression tests, targeted `git diff --check`, and a temporary Microsoft Edge interaction preview that searched `pro`, clicked `PROBATION`, confirmed the value changed, and confirmed the dropdown closed. Temporary preview files and server were removed.

### 2026-11-16: self-service company text aligned with employee cards

- At the user's request, aligned the shared text roles between the self-service profile and employee grid reference. `frontend/src/features/self-service/components/ProfileBanner.tsx` now renders the company/branch row with `ui-text-emphasis`, matching `frontend/src/features/employees-hr/employees/components/EmployeesGridView.tsx`; name, email, position, department, captions, and badges already used their matching shared roles.
- Preserved the self-service-only phone, supervisor, work-site, and joined-date fields and did not restore the previously removed branch divider line. Extended `frontend/tests/profile-banner.test.mjs` to require all six shared text roles in both cards, emphasized company text, and no emphasized-row top border.
- Verification passed: frontend type-check, focused ESLint, 5/5 profile tests, and targeted `git diff --check`.

### 2026-11-16: employee header action menu simplified and Settings glitch fixed

- At the user's request, `frontend/src/features/employees-hr/employees/components/EmployeesHeader.tsx` no longer renders `Recruit a new hire` or `Change employment status` in the three-dot header menu. Those workflows were removed only from this shortcut menu; their routes and employee-row status actions remain available elsewhere.
- The menu now appears only when the user can manage employee settings and contains only `Employee settings`. Replaced the dropdown `onSelect` programmatic navigation with a semantic `<Link to="/employees/settings">`, allowing Radix DropdownMenu to close normally during route navigation and removing the reported click glitch. Removed the obsolete callback props and `useNavigate` wiring from `frontend/src/features/employees-hr/employees/page.tsx` while preserving unrelated checkbox/bulk-action worktree changes.
- Added `frontend/tests/employee-header-actions.test.mjs` to enforce the settings-only menu and direct routed link. Verification passed: frontend type-check, focused ESLint, 2/2 regression tests, and targeted `git diff --check`.

### 2026-11-16: duplicate footer Settings link removed

- At the user's request, removed the `/settings/preferences` Settings link below Notifications from `frontend/src/components/layout/sidebar/SidebarFooter.tsx`. The standalone `/settings` navigation item in `frontend/src/components/layout/Sidebar.tsx` remains unchanged, and the shared footer change applies to both desktop and mobile navigation.
- Verification passed: `npm --prefix frontend run type-check`, `npm --prefix frontend run lint`, `npm --prefix frontend run build` (2981 modules), and `git diff --check -- frontend/src/components/layout/sidebar/SidebarFooter.tsx`. The build retained nonblocking PostCSS `from` and large-chunk warnings. No browser-based visual verification was performed.
- The footer file and navigation tests already contained unrelated worktree changes; those were preserved. The build updated the existing ignored `out/` output, with no new source files created.

### 2026-11-16: Administration Settings and Recycle Bin sidebar placement swapped

- At the user's request, `frontend/src/components/layout/topbar/constants.ts` now places `Recycle Bin` as the third Administration child after `Admin Portal` and `Organization`. The Administration system-settings destination (`/settings`) moved to the standalone navigation position previously occupied by Recycle Bin. The system-settings destination is separate from the personal-preferences route (`/settings/preferences`); the current `SidebarFooter.tsx` does not render the personal-preferences link.
- Updated both desktop and mobile filtering in `frontend/src/components/layout/Sidebar.tsx` and `frontend/src/components/layout/topbar/MobileDrawer.tsx`. Recycle Bin retains the existing `canOpenRecycleBin` access rule for admins, branch admins, and the bootstrap admin; the standalone system Settings entry retains the `settings` module permission.
- Updated the Task 18 navigation matrix in `tests/frontend/task18-cross-module-integration.spec.ts` to assert the Administration child order and account for standalone Settings while preserving 44 unique destinations.
- Verification passed: frontend type-check; focused ESLint on the three navigation source files; Task 18 navigation-matrix Playwright test (1/1); and focused sidebar/navigation Node tests (12/12). A separate installed-Edge mobile-drawer run reached the application but its existing harness assertion failed because the drawer's `Core` heading remained hidden after the test clicked `More Apps & Modules`; this did not produce evidence of a route, permission, or duplicate-destination regression. The temporary Edge config was removed.

### 2026-11-16: duplicate sidebar Notifications control removed

- Removed the Notifications link and unread badge from `frontend/src/components/layout/sidebar/SidebarFooter.tsx`, which removes it from both the desktop sidebar and mobile drawer. The top-bar `NotificationDropdown` and unread-count badge remain unchanged and are now the only navigation control for notifications.
- Removed the redundant notification hook from `frontend/src/components/layout/Sidebar.tsx` and the now-unused notification props from `SidebarFooter.tsx`, `frontend/src/components/layout/topbar/MobileDrawer.tsx`, and `frontend/src/components/layout/TopBar.tsx`. Existing unrelated changes in those files were preserved.
- Added a regression assertion to `frontend/tests/sidebar-navigation.test.mjs` requiring no `/notifications` footer link while preserving `NotificationDropdown` with `unreadCount` in the top bar. Verification passed: frontend type-check, focused ESLint, and 13/13 focused sidebar/navigation tests.

### 2026-11-16: custom radius work fully reverted

- At the user's request, removed every radius-specific customization introduced during this conversation while preserving unrelated UI and behavior changes. Deleted `frontend/src/styles/employee-radius.css` and removed its `index.css` import. Removed `data-employee-ui` from `AppLayout.tsx`, `CreateChangeStatusModal.tsx`, and `EditMovementInfoModal.tsx`; removed the now-unneeded `data-self-service-seam` attributes.
- Restored `frontend/src/styles/sidebar-navigation.css` radius values to the original source: rail 0, edge toggle/child/profile/mobile panel 10px, brand 8px, nav items 9px, and circular unread/avatar/footer badges. Restored sidebar flyout utilities in `NavItem.tsx` to `rounded-xl`/`rounded-lg`. The previously verified `overflow: hidden` and fixed inner-width rules remain, so the hover glitch fix is preserved.
- Restored self-service components from explicit `rounded-[12px]` to their original semantic styles: card shells `rounded-xl`, controls/day cells `rounded-lg` or component defaults, status tags `rounded`, and site/count badges `rounded-full`. New attendance-reason UI follows the same established styles. No explicit conversation-wide 4px, 8px, or 12px utility remains in self-service.
- Added `frontend/tests/radius-restoration.test.mjs`. Verification passed: frontend type-check, focused ESLint, 18/18 focused tests, and targeted diff checks. Headless Edge confirmed the restored computed mix: sidebar 0px, nav 9px, circular avatars/badges, standard action 10px, status tag 4px, and theme-defined card shells. Temporary preview assets were removed.

### 2026-11-16: reference-style My Attendance layout

- Updated My Attendance to match the user's first reference image in this sequence: Last 30 Days Summary, Last 7 Days, then Daily Attendance Records. `frontend/src/features/self-service/components/CheckInTab.tsx` now renders `AttendanceHistoryCard` directly after the seven-day strip using the same rolling 30-day `d.records`, `d.totalHours`, and `d.totalHoursFormatted` as the summaries. `TabContent.tsx` no longer mounts a second attendance view, so counts, totals, and rows stay synchronized and the duplicate request is gone.
- Removed the extra Attendance Log heading/month selector/four KPI-card section and its dedicated monthly fetch by deleting `components/AttendanceTab.tsx`, `components/attendance/AttendanceStatsSummary.tsx`, and `hooks/useAttendanceTabRecords.ts`. `AttendanceHistoryCard.tsx` retains total hours plus record count in its header and responsive desktop/mobile record rows. The user later requested a more compact table: it now uses a 40px title bar, 36px column header, 58px minimum desktop rows (about 62–63px with two-line values), smaller secondary text and tighter badges. Incomplete rows show neutral dashes without separate Today/Working styling; mobile cards use reduced padding.
- Internal summary/table elements have naturally straight seams without radius-scoping attributes; outer shells, count badges, status tags, and day cards use their original semantic radius classes. Added `frontend/tests/self-service-attendance-layout.test.mjs` to protect the section order, shared dataset, removed duplicate view, compact sizing, semantic corner classes, and neutral incomplete-record presentation.
- Verification passed: frontend type-check; focused ESLint on all changed TSX components; the latest focused suite including radius restoration passed 18/18; and targeted `git diff --check` passed. Earlier headless Edge checks at 1440px and responsive 375px confirmed 40px/36px/62–63px compact desktop title/column/row measurements, reduced mobile padding, and no horizontal overflow. Temporary preview assets were removed.

### 2026-11-16: compact self-service profile reference applied

- User supplied a compact two-column profile/attendance reference to replace the stretched self-service header. Updated `frontend/src/features/self-service/components/ProfileBanner.tsx`: avatar beside name and site badge, email/phone with icons, job details with supervisor still beneath position, and a softly tinted attendance panel. The user later removed both the horizontal line below contact details and the vertical line before attendance; whitespace now separates those areas. Completed shifts use a green status panel instead of a grey disabled action; idle/working buttons and inline reason forms remain connected. Active employee badge remains removed and shared typography plus the restored semantic corner styles remain.
- Added `frontend/src/styles/self-service-profile.css`, imported by `frontend/src/index.css`. The profile card fills its actual parent width and uses `container-type: inline-size`, so it responds to the current self-service content area rather than a fixed viewport breakpoint. At 30rem and above, the layout now uses `repeat(2, minmax(0, 1fr))`: employee details and Attendance each occupy half the available content width after the user requested that Attendance extend to the center. Narrower containers retain the single-column stacked layout. The CSS no longer creates horizontal or vertical pseudo-element separators, and desktop attendance no longer has divider padding.
- Added a responsive CSS regression assertion to `frontend/tests/profile-banner.test.mjs`, updated for the equal-column layout. Latest half-width verification passed: `node --test --test-isolation=none frontend/tests/profile-banner.test.mjs` (4/4), frontend type-check, and frontend production build (2981 modules). The build retained nonblocking PostCSS `from` and large-chunk warnings. Earlier headless Edge checks confirmed responsive stacking and no horizontal overflow before these width adjustments; no new browser-based visual verification was performed for the latest equal-column change.
- At the user's request, reduced excessive Attendance padding without changing the equal-column layout: `ProfileBanner.tsx` now uses `p-3` at all sizes instead of `p-3 sm:p-4` (16px to 12px on desktop), and `components/checkin/AttendanceReasonForm.tsx` now uses `p-2` instead of `p-3` (12px to 8px). Verification passed: combined profile-banner and attendance-reason tests (11/11), focused ESLint on both components, frontend type-check, and frontend production build (2981 modules). No new browser-based visual verification was performed.

### 2026-11-16: CSV exports removed across all modules

- User requested removal of every CSV export, including the self-service export menu. Removed CSV format entries, branches, imports, callback props and handlers across attendance/shifts, analytics/reports, documents, employee directory/status changes/complaints/warnings, IT/assets/tools, leave/calendar, announcements, org chart, payroll/finance/benefits/NSSF/payroll approval, recruitment/offboarding, self-service, audit, meetings/performance/training and clock locations. Deleted 45 dedicated CSV implementation files and their barrel re-exports. Other worktree edits existed before this task and were preserved.
- Main affected file families: module `components/*ExportMenu.tsx`, `exports/index.ts`, `exportUtils.ts`, legacy header/filter/export callbacks. Removed CSV-only clock-location and overtime download actions from `frontend/src/features/biometric-devices/terminal/components/ClockLocationsTab.tsx`, `frontend/src/features/attendance-scheduling/attendance-logs/hooks/useAttendanceOvertime.ts`, `tabs/OvertimeTab.tsx` and `components/overtime/OvertimeFilterBar.tsx`.
- `frontend/src/features/missions/hooks/useMissionsData.ts` and `frontend/src/features/working-outside/hooks/useWorkingOutsideData.ts` had Excel-labelled actions that actually wrote CSV. Converted them to actual XLSX using the existing `xlsx` wrapper, preserving raw cell values and adding failure handling. CSV import components/parsers and document type support remain. Updated status-change import guidance so it no longer promises a CSV export from the list. No backend CSV endpoint was found or changed for this task.
- Added `frontend/tests/export-formats.test.mjs`: 32 passing checks cover absence of CSV writers/handler names across modules, rendered menus from 28 export menu/header components retaining PDF/Excel/Word/JSON as appropriate, retained employee/recruitment/NSSF CSV imports, and two valid ZIP-based XLSX workbook exports with comma/quote-containing cells.
- Verification passed: `npm --prefix frontend run type-check`, `npm run build:client` (2983 modules, production build succeeded), `npm --prefix frontend run lint`, `node --test --test-isolation=none frontend/tests/export-formats.test.mjs` (32/32), and `git diff --check`. Build printed a nonblocking PostCSS `from` warning and large-chunk warnings. Temporary codemods, source snapshots and test output were removed; no real data was exported and no commit/push was requested.

### 2026-11-16: shared employee summary typography

- User requested consistent summary text and reusable global text styles. Added `frontend/src/styles/typography.css`, imported by `frontend/src/index.css`: `ui-text-title` (16px/24px, weight 600), `ui-text-body` and `ui-text-secondary` (14px/20px, weight 400), `ui-text-emphasis` (14px/20px, weight 600), `ui-text-caption` (12px/16px, weight 400), and `ui-text-badge` (12px/16px, weight 500). Roles share the existing sans font stack and include an explicit Khmer font rule. They are opt-in classes, not a global text-size override.
- Applied to `frontend/src/features/self-service/components/ProfileBanner.tsx` and `frontend/src/features/employees-hr/employees/components/EmployeesGridView.tsx`. Self-service position, phone, supervisor and department now use the same body style; supervisor remains below position, and the removed Active badge stays removed.
- Verification: frontend type-check and targeted diff checks passed. Headless Edge verified identical title/body font families, sizes, weights and line heights for both roles at 375px and 1280px in English and Khmer, with no horizontal overflow. Temporary preview files were removed.

### 2026-11-16: inline attendance reason forms restored

- User requested that the profile attendance button reveal a text form for late check-in and early checkout. `frontend/src/features/self-service/components/checkin/AttendanceReasonForm.tsx` supplies a required textarea, Submit and Cancel using the restored semantic component corners. `ProfileBanner.tsx` accepts the inline form, wired by `DesktopSelfServiceView.tsx`; `MobilePresenceAttendance.tsx` renders the same component.
- `frontend/src/features/self-service/attendanceReason.ts` evaluates the employee timezone and schedule: arrival after late grace prompts; any checkout before shift end prompts, including within early-leave grace. `hooks/useCheckInData.ts` passes the resolved schedule into `useCheckInMutations.ts`. No attendance write happens until a nonblank reason is submitted; cancellation writes nothing. GPS is verified on submission and late status is checked again after GPS. In-flight actions reject duplicate submissions, and failures preserve the form for retry.
- `hooks/useClockInOutActions.ts` sends check-in notes prefixed `Late check-in reason:` and checkout `earlyReason`; both successful actions force attendance reload. `backend/modules/attendance/services/self-attendance.service.ts` appends supplied early reasons whenever early minutes are positive, preserving previous notes even within grace. API reasons remain optional for other clients; no server eligibility rule changed.
- Verification: frontend and backend `npm --prefix <workspace> run type-check` passed. `node --test --test-isolation=none frontend/tests/attendance-reason-flow.test.mjs` passed 7 tests. `node --import tsx --test --test-isolation=none backend/modules/attendance/tests/self-attendance-reasons.test.ts` passed 1 test including preservation of late plus early notes one minute before shift end. Headless Edge with mocked attendance writes verified both forms at 375px and 1280px, correct payloads, successful close, and no horizontal overflow. Actual employee punches were not submitted. Temporary browser fixtures were removed.
- Other worktree changes predated this task and must be preserved. Employee/self-service UI uses the original mixed corner styles with no scoped global override; the self-service manual Time Log form remains removed.

Latest observed `git status --short` snapshot after the self-service/favicon work:

- Self-service modifications remain in `frontend/src/features/self-service/hooks/useCheckInMutations.ts`, `frontend/src/features/self-service/hooks/useClockInOutActions.ts`, and `frontend/src/features/self-service/pages/page.tsx`.
- `frontend/public/favicon.ico` is newly created and verified.
- Numerous attendance time-log/time-request files and components are modified or untracked; these are unrelated concurrent changes and must be preserved.
- `.agents/skills/memory/` contains this project handoff.
- Earlier package override changes are no longer shown as modified in the latest targeted status check.

This is only a snapshot and may already be stale. Do not attribute or revert unrelated worktree changes. Run `git status --short` and inspect relevant diffs before making further changes.

### 2026-11-17: home and office phone values restored when reopening employee edit

- `frontend/src/features/employees-hr/employees/hooks/employeeEditFormMapper.ts` omitted `home_phone` and `office_phone`, leaving both at empty initial defaults when reopening. Added both fields from the employee record with empty-string fallbacks. Existing `useEmployeeFormSubmission.ts` already sends both fields, and backend validators and update policy already permit both.
- Verification: `npm --prefix frontend run type-check` and focused `git diff --check` passed. No live employee save or browser round-trip was performed.

### 2026-11-17: complete current employee form PDF and Word exports

- Mounted `AddEmployeeExportMenu` in the shared `AddEmployeeModal.tsx`, available in create and edit mode. Replaced candidate hiring-template calls and 33-field labels with employee-specific PDF and Word exports using current in-memory form values, including unsaved edits.
- Added `frontend/src/features/employees-hr/employees/exports/employeeFormExportData.ts`: recursive field/value snapshot preserves every top-level field, nested history/table entry, booleans, zeros, empty fields, and attachment metadata/URLs. NSSF joining date follows Joining Info. Shared snapshot drives both formats; HTML text is escaped.
- Added `exports/exportEmployeeForm.ts`: printable A4 PDF preview and actual DOCX download via existing `docx` dependency. Attachment binaries are not embedded. Updated `components/add-employee/AddEmployeeExportMenu.tsx` with error handling.
- Verification: frontend type-check, focused ESLint, `git diff --check`, and `node --test --test-isolation=none frontend/tests/employee-form-export.test.mjs` (2/2) passed. Production build passed (2,985 modules); existing PostCSS and chunk-size warnings remain. No live browser/download layout verification performed.

### 2026-11-17: Hanuman Khmer font in employee form exports

- User requested Hanuman for Khmer in exports. `frontend/src/features/employees-hr/employees/exports/exportEmployeeForm.ts` now bundles regular/bold Khmer WOFF2 URLs into the PDF iframe with explicit font-face definitions and waits for `document.fonts.ready` before printing. Word document and heading defaults use Hanuman for complex-script/East Asian text, retaining Arial for Latin. Word recipients need Hanuman installed; the DOCX does not embed a font binary.
- Updated `frontend/tests/employee-form-export.test.mjs` to resolve font assets in its loader and verify PDF font-face URLs plus actual DOCX `word/styles.xml` Hanuman settings. Type-check and 7/7 focused tests passed. No visual rendering verification performed.

### 2026-11-17: contract End Date beside Effective Date in exports

- Added End Date after Effective Date in the shared employee XLSX template (`employeeFormXlsxTemplate.ts`), expanding it to 108 columns. Header cells, widths, section references, merges and data styles shift together. `employeeFormXlsxData.ts` exports `contract_end_date` with `fdc_end_date` fallback and updates date/number column positions. Applies to directory and add/edit Excel exports.
- `employeeFormExportStructure.ts` places Contract End Date beside Effective Date and labels it End Date for PDF/Word. Updated existing XLSX tests for shifted columns, typed date serial, headers, colors, merged ranges and numeric values. XLSX tests passed 10/10; frontend type-check passed.

## Outstanding Issues and Blockers

### 2026-11-17: full employee XLSX import corrected, new employees only

- User asked to make employee import work with the full export workbook. Explicit user decision: **reject existing Employee IDs and import only new employees**, rather than updating existing employees. No real employee records were imported or changed during this work; actual source workbook was read only and QA saves used mocks.
- Initial actual-file check found 107 columns and one employee row but zero detected headers/valid records. Shared reader failed on inline strings with xml:space and Khmer rich-text runs. Added `frontend/src/lib/xlsx-xml.ts` and refactored `xlsx-read.ts`: supports arbitrary cell attribute order, empty cells/shared strings, inline/shared rich text, XML numeric entities and Unicode without exposing formatting tags as data. Existing CSV reader stays supported.
- Added import modules under `frontend/src/features/employees-hr/employees/components/import/`: `spreadsheetScanner.ts` detects the real header row and emits unique section-qualified column keys plus actual worksheet row numbers; `fullFormColumns.ts` maps basic fields by section and label, preventing Birthday/Title/Position/Salary/Date/Manager collisions; `fullFormRecords.ts` and `fullFormImport.ts` preserve all eight nested bank/identity/emergency/family/education/training/employment/achievement groups, NSSF, contacts, residency, contract pay, payroll settings and nine rate-item amounts. Export continuation rows are grouped into one employee using employee identity and ordinal, without treating distinct repeated IDs as continuation rows. The provided 107-column format and legacy 106-column full format are supported.
- Updated `excelUtils.ts`, `columnMatcher.ts`, `types.ts`, `fieldNormalizer.ts`: full exports use the section parser; simpler templates retain editable auto-mapping; added a missing Basic Salary mapping field, narrowed ambiguous fuzzy matching, validate calendar dates, preserve signed/zero amounts, and reject masked/invalid salary values. Plain imported text is not HTML-decoded twice, preserving literal address markers/entities. Mapping labels now match user preferences (Khmer Name, Employee ID).
- Added `importValidation.ts` to flag existing/repeated IDs, email and phone conflicts and invalid contact values without clearing identifying data. `ImportEmployeesModal.tsx` loads existing directory keys for preview validation, revalidates mapping/form edits, resets stale upload state, explains new-employee-only behavior and automatic nested sections, and uses readable separator/arrow labels. Invalid duplicate rows remain visible and excluded from Confirm & Import. `ImportDropzone.tsx` accurately advertises XLSX/CSV rather than unsupported binary XLS.
- Added `employeeImportPayload.ts` to build the complete save payload. Unknown supplied business units/sites fail instead of being silently reassigned. NSSF and payroll mode/value settings are stored under `hiring_info`, matching current backend/profile storage. `importActions.ts` rechecks all conflicts immediately before any POST, preserves IDs/contact details, and enforces the existing 500-employee batch limit. Added `importExtraFields.ts`; updated `formHydrator.ts` so Edit in Form preserves nested records/NSSF/residency and distinct contract salary, including zero values.
- Backend `backend/modules/employees/services/employee.service.ts` now validates each imported row with CreateEmployeeSchema, maps only known writable fields through existing form-field mapping, converts scalar dates for Prisma, rejects existing/repeated Employee IDs/email/phone in a serializable transaction, rolls back the batch on a conflict, and invalidates HTTP cache after success. Existing employees are never updated by this import path. No schema migration or unrelated access-policy changes were made.
- Added `frontend/tests/employee-full-form-import.test.mjs` (9 cases) and helper `tests/helpers/employee-import-loader.mjs`. Combined employee full-import/export/global export-format checks passed 51/51; latest focused import+XLSX run passed 19/19 after final validation/preview changes. Tests cover 107/106-column files, duplicate headers, rich Khmer text, continuation records, nested save payload matching the backend schema, form editing, conflicts before writes, CSV/simple templates, malformed dates, masked pay and signed/zero amounts. Added three backend import cases to `backend/modules/employees/tests/employee.http.test.mjs`; focused import HTTP tests passed 8/8 across /api and /api/v1 (58 unrelated cases skipped).
- Root `npm run type:all` passed (frontend/backend). Focused frontend ESLint and targeted diff checks passed; frontend production build passed with existing PostCSS/chunk warnings. Final small preview guidance/contact validation edits were rechecked with focused tests, lint and the mocked browser flow. Actual provided workbook scans 107 unique section-qualified columns into one structurally valid employee; its complete payload passed the backend schema using synthetic organization lookups. No live duplicate check or real database import was performed.
- Headless Edge exercised the real import modal using fictional XLSX records and mocked API: upload, mapping, two-employee preview, existing ID rejection, Confirm & Import saving only the single new employee, with Khmer, zero salary, residency, family records and NSSF preserved. Inspected mapping/preview screenshots. Temporary fixture/server/bundle/screenshots removed; unrelated existing `.tmp` contents and concurrent export/announcement edits were preserved.

### 2026-11-17: Announcements promoted out of Operations

- Moved `/announcements` from Operations children to a standalone top-level Core item immediately after Self-Service in `frontend/src/components/layout/topbar/constants.ts`. Desktop sidebar, mobile drawer and module search share this catalog, so all inherit the move. Existing route, megaphone icon and announcements module permission remain intact; search contains one announcement destination.
- Verified the catalog at runtime: exactly one top-level announcement entry, none under Operations, original permission retained, single search result. Focused ESLint and targeted diff check passed. Navigation suites passed 14/14 with `node --experimental-vm-modules --test --test-isolation=none frontend/tests/sidebar-navigation.test.mjs frontend/tests/navigation-interactions.test.mjs`. Initial invocation without the VM modules flag failed eight interaction harness cases; rerunning with the required flag passed all. No visual browser verification performed for this catalog-only change.

### 2026-11-17: add/edit employee Khmer Name label simplified

- Also renamed Employee Code to Employee ID and Auto Employee Code placeholder to Auto Employee ID in the same shared PersonalIdentityFields component for both add/edit forms. The employee_code data property and save behavior remain unchanged. Focused ESLint and targeted diff check passed.

- Removed `(KH Name)` from the shared add/edit employee form label in `frontend/src/features/employees-hr/employees/components/add-employee/personal/PersonalIdentityFields.tsx`; it now reads Khmer Name. Field behavior is unchanged. Focused ESLint and targeted diff check passed.

### 2026-11-17: announcement page refined to latest supplied table reference

- User provided a Draft Announcements screenshot as the visual reference. Existing announcement records are published broadcasts without draft status, start/end scheduling or attachment fields; implemented the visual hierarchy using real data rather than inventing those capabilities. Title remains Company Announcements, with Manage your announcements in one place subtitle and a purple New Announcement action. Existing composer/drawer, permissions, partner-branch shield and mobile feed remain connected.
- Updated `frontend/src/features/notifications-announcements/announcements/components/AnnouncementHeader.tsx`, `FilterBar.tsx`, `AnnouncementTableView.tsx`, `Pagination.tsx`, `hooks/useAnnouncementFilters.ts` and `page.tsx`. Desktop now uses a pale background, compact search left, always-visible audience dropdown right, icon-only More filters control, small neutral audience badges, restrained priority badges, 64px table rows, horizontal ellipsis actions and integrated table/footer border. Advanced tabs/category/priority/export/layout controls remain in the expandable panel. Table columns are Announcement, Audience, Published, Category, Priority, Actions. Published dates remain actual stored values. Heading uses system Poppins display type; body retains system sans typography.
- Added an explicit All Employees audience filter option distinct from All Audiences, mapping its UI value all-employees to stored visible_to=all. Compact footer retains page-size selection plus accessible previous/next controls and current/total page count; page-size changes reset to page 1.
- Updated `frontend/tests/announcement-reference-layout.test.mjs` for the new hierarchy/columns and `tests/frontend/api-migration.spec.ts` for the New Announcement label. Combined announcement and export-format regression suites passed 36/36. Frontend type-check, focused ESLint, production build and targeted diff checks passed; existing nonblocking PostCSS and chunk-size warnings remain. Final small typography class adjustment was rechecked with focused lint/diff and browser preview.
- Headless installed Edge preview rendered the actual header/filter/table/pagination components and filter hook with mock data and production CSS/fonts. Verified 1440px desktop and 1024px tablet screenshots, search/clear, audience filtering (including All Employees and Management), advanced urgent-priority filter/clear, row Edit and New Announcement callbacks, disabled one-page pagination, no document overflow at 1440/1024/375, and no browser page errors. This was a component fixture, not an authenticated live data/backend write test. Existing mobile feed was retained; the 375px fixture check only verified overflow. Temporary fixture, server, bundle and screenshots were removed; no announcement was actually created, edited or deleted.

### 2026-11-17: XLSX section fills limited to two requested colors

- Khmer typography request: use Khmer OS Battambang for Khmer text and Hanuman (user spelled Hunuman) as fallback, while Latin text remains Poppins. Added `exports/employeeExportFonts.ts` with canvas-based availability detection for installed Battambang and a Hanuman fallback; no FontFaceSet.check-only assumption is used. `exports/exportEmployeeFormXlsx.ts` now writes explicit rich-text font runs in Khmer-containing cells, preserving Latin runs as Poppins and original Unicode/spacing/XML escaping. Builder accepts an optional Khmer font for deterministic tests; normal downloads select the font on the exporting browser. All styling, numeric/date types and data remain intact.
- Verification: 10/10 XLSX tests passed, including Battambang/Hanuman selection, real XLSX rich-text font markup for pure Khmer and mixed-language cells, unchanged text and typed dates. Frontend type-check, focused ESLint and targeted diff checks passed. Regenerated the fictional sample workbook with Khmer and mixed-language text using the Hanuman fallback in Node. Native Excel visual rendering was not performed; existing unrelated exportEmployeeForm.ts work was preserved.

- Added Title (honorific, e.g. Mr/Ms) immediately before Full Name (EN) in XLSX exports, per user request. Output now has **107 columns A:DC**, with Title at C and English name at D. Added `exports/employeeFormXlsxTemplate.ts` to derive the additional column from the untouched reference JSON: shifts later header cells, section anchors, column widths and data style references, and inserts a 12-character Title column. `employeeFormXlsxData.ts` exports source.title and shifts date/number column positions. `employeeFormXlsxStyles.ts` now finds the NSSF boundary using its header label rather than fixed column letters; `exportEmployeeFormXlsx.ts` derives the last column from the header count. Updated existing 9/9 tests verify new column values, shifted data, dates, section merges, fills, fonts and full sensitive values. Type-check, focused ESLint, production build and targeted diff checks passed; existing PostCSS/chunk-size warnings remain. Regenerated the synthetic sample workbook with a Title value. Earlier A:DB/106-column references below are historical; unrelated current exportEmployeeForm.ts changes were preserved.

- Employee view detail Working Shift now displays only the assigned shift name, without the appended `(08:00 - 17:00)` time range. Changed the display-only `working_shift_name` construction in `frontend/src/features/employees-hr/employees/hooks/useEmployeeProfile.ts`; the assigned shift and stored start/end times remain unchanged. Only consumer is JoiningMainInfoSection. Focused ESLint and targeted diff checks passed.

- Removed the literal `(44 hrs/wk)` suffix from working schedule text in XLSX exports via `employeeFormXlsxData.ts`. Shift start/end times remain, and the original employee/form value is not modified. Extended the existing mapping check to verify the cleaned schedule and no source mutation; 9/9 XLSX tests, focused ESLint and targeted diff checks passed.

- Latest text preference: center all XLSX cells horizontally and vertically and disable wrapping. `employeeFormXlsxStyles.ts` applies center/center, wrapText=0, shrinkToFit=1 to every header and data style, retaining fills/fonts/borders/number formats. Header-only explicit newlines are removed. `exportEmployeeFormXlsx.ts` keeps data rows at 45pt instead of growing them for wrapping. Updated existing checks verify all style definitions have the requested alignment, no wrapping, and retained number formats; 9/9 tests, focused ESLint and targeted diff checks passed. Updated the synthetic sample workbook. This supersedes historical wrapped/top-aligned text behavior.

- Added native Excel thin neutral-gray borders on all four sides of header/subheader cells at the user's request for hr-like separators between columns and header levels. `employeeFormXlsxStyles.ts` appends a header-only border definition and explicitly applies it to header styles; merged section titles, Poppins/bold typography, two fill colors and unfilled data cells remain intact. Extended existing assertions to verify four-sided borders and explicit header border application; all 9 XLSX tests, focused ESLint and targeted diff checks passed. Updated the synthetic review workbook with the divider styles.

- Latest header alignment fix: reference Employment History title had no merged range, so centering affected only AX1. `employeeFormXlsxStyles.ts` now derives all 16 multi-column title merges from the 17 section boundaries, including `AX1:BF1`, and aligns NSSF to its entire `BM1:BW1` section by placing its title at BM1. Tax remains a single CS1 cell. Header titles are placed only at each section's first column; all original field/data columns are retained. `exportEmployeeFormXlsx.ts` uses these derived ranges. Updated regression tests pass 9/9, focused ESLint and diff checks pass, and the synthetic sample workbook was updated. This supersedes earlier claims that every original merge remains unchanged.

- Latest XLSX export request: include full available salary, birthday, NSSF and identity values regardless of the on-screen salary visibility toggle. Removed export-only salary masking and the showSalary argument from `employeeFormXlsxData.ts` and `exportEmployeeFormXlsx.ts`; `exportEmployeesXLSX.ts` no longer passes screen visibility into the workbook builder. Existing server/module/branch access rules were not modified. Fields absent from the supplied record remain blank.
- `employeeFormXlsxData.ts` now also resolves NSSF and payroll settings from `hiring_info` for directory records, matching existing edit/profile mapping. This prevents directory exports from omitting those stored nested values.
- User requested the system's Poppins font with bold headers. `employeeFormXlsxStyles.ts` now assigns Poppins to all workbook font definitions; both header rows keep the bold font style. Header-only gray/blue fills and all unfilled data cells remain intact.
- Latest verification: 8/8 XLSX tests passed, including an actual directory export with showSalary false containing full salary, birthdate, NSSF and identity values, legacy hiring_info resolution, all font names Poppins, bold header font, valid date/number types, and header/body fill rules. Focused ESLint, targeted diff checks and production build passed (existing nonblocking PostCSS/chunk warnings). Regenerated `outputs/employee-form-format-sample.xlsx` with fictional data showing the requested fields and typography. This supersedes all historical masking behavior below.

- Final user clarification supersedes all prior body-fill decisions: use **only `#F2F2F2` and `#DAE9F8` in headers**, with **no fills on any employee data cell**, including all original reference yellow/other fills. `employeeFormXlsxStyles.ts` now emits only the two solid header fill definitions, sets every original body style to fillId 0 while preserving numeric/date/alignment rules, and removes inherited colored font settings. Headers use bold Calibri, centered/wrapped labels, centered vertical alignment and 32pt/42pt title/label row heights. Cleaned the duplicated Training History title. All 106 columns, widths and merged ranges remain intact. The original reference JSON is unchanged.
- Latest verification: 7/7 XLSX tests passed, asserting all header cells alternate correctly, every data cell is unfilled, date formats survive, and header sizing/alignment is consistent. Focused ESLint and diff checks passed. Regenerated `outputs/employee-form-format-sample.xlsx` with fictional data and inspected a headless Edge rendering of the generated worksheet XML across section boundaries; temporary QA files removed. Native Excel rendering was not performed.

- Latest correction: the two colors apply **only to the two header rows**, alternating by section. Restored original reference styles/fills for every employee data cell. The helper now appends header style/fill variants after untouched original definitions; the XLSX builder no longer applies section fills to body cells. Layout, headers, merges, widths, fonts, number formats and mapping are unchanged. Updated 7/7 XLSX tests and focused ESLint/diff checks passed; regenerated the synthetic sample workbook. This correction supersedes the whole-section coloring described below.

- User explicitly replaced the reference's background palette with alternating `#F2F2F2` and `#DAE9F8`, starting with gray for Employee Info. Applied across each entire section: merged title cells, field header cells and all employee/continuation cells. NSSF Registered at BM belongs to the NSSF section even though its merged title begins at BN.
- Added `frontend/src/features/employees-hr/employees/exports/employeeFormXlsxStyles.ts`, deriving two fill variants per original style while retaining fonts, borders, alignment and number formats. Original template remains unchanged. Updated `exports/exportEmployeeFormXlsx.ts` to use the section styles in both header rows and data rows. Generated fill definitions contain only the two requested solid colors (plus Excel's required none/gray125 defaults); yellow and prior background fills are removed from output.
- Updated `frontend/tests/employee-form-xlsx.test.mjs`; 7/7 checks passed, including every cell's section-color assignment across all 106 columns and date-format retention. Focused ESLint and targeted diff checks passed. Regenerated the synthetic review workbook at `outputs/employee-form-format-sample.xlsx` with the new colors.

### 2026-11-17: exact testing.xlsx layout implemented for XLSX first

- User clarified that exports must follow the actual spreadsheet layout, then explicitly prioritized XLSX. The earlier PDF/Word vertical field/value layout is not the requested wide worksheet layout; future PDF/Word work should follow the user's latest format direction. The original workbook was available again at the supplied Downloads path; it was read only.
- Added `frontend/src/features/employees-hr/employees/exports/templates/employee-form-template.json`, containing only the reference's two header rows, 106 header labels (A:DB), 15 exact merged ranges, column widths, data-column style indices, complete styles and theme. No sample employee values/shared strings, workbook author metadata, hyperlinks or external relationships were retained. The reference's yellow/gray section colors, Calibri formatting and exact headings remain.
- Added `exports/employeeFormXlsxData.ts`: maps current employee/form values into the exact 106 template columns, including all eight repeating record groups, NSSF fields, joining/contract/payroll values and the nine named rate amounts. Nested records generate continuation rows with repeated employee identity; scalar salaries appear only once, avoiding duplicate totals. NSSF joining date follows current Joining Info; zero/false values are preserved. Directory salary masking also covers history wages, NSSF compensation, contract rates, tax salary and allowances.
- Added `exports/exportEmployeeFormXlsx.ts`: creates a real XLSX using the existing project ZIP writer, preserving the template styles/theme/header XML/merges/widths; freezes the two header rows, sizes data rows for wrapping, writes valid dates as typed Excel dates and amounts as numbers, and keeps phones/account/ID values as strings. User text is escaped and stored as text so spreadsheet formula-looking content stays literal. No package was added.
- `components/add-employee/AddEmployeeExportMenu.tsx` now provides Export Excel from the current in-memory form, with failure handling. `exports/exportEmployeesXLSX.ts` now uses the same exact workbook layout for directory exports while retaining manager-name resolution and explicit showSalary handling. PDF/Word handlers remain as previously implemented.
- Added `frontend/tests/employee-form-xlsx.test.mjs` (6/6). Combined `node --test --test-isolation=none frontend/tests/employee-form-xlsx.test.mjs frontend/tests/employee-form-export.test.mjs frontend/tests/export-formats.test.mjs` passed 45/45. Final frontend type-check, focused ESLint, production build, and targeted diff checks passed. Existing nonblocking PostCSS and chunk-size build warnings remain.
- Headless Edge QA parsed every generated XML part and compared both header rows (cell positions, style indices and text), all 106 columns, 15 merges, widths, styles and theme directly against the original testing.xlsx. They matched. Visually inspected synthetic worksheet HTML previews at employee/history/NSSF/payroll sections; this was not native Excel rendering. Temporary QA script/screenshots were removed. Retained a synthetic review workbook at `outputs/employee-form-format-sample.xlsx`; no actual employee record was modified or exported by QA. No commit/push was requested.

### 2026-11-17: PDF and Word employee form sections aligned to workbook reference

- User supplied `testing.xlsx` as the employee-information structure for both edit/create form export types. Read workbook section/header rows without changing the original or copying its employee records into project memory. The requested work updates application exports; it does not create a System Design document.
- Added `frontend/src/features/employees-hr/employees/exports/employeeFormExportStructure.ts`: 17 reference sections in order: Employee Info, Employee Bank Account, Identification Info, Current Address Info, Contact Info, Emergency Contacts, Family Member Info, Education History Info, Training History Info, Employment History Info, Achievement & System Recognition Info, NSSF Info, Joining Info, Contract Info, Payroll Structure, Tax Info, Rate Item Info. Personal/Payroll Attachments and Asset follow as supplemental sections; unknown future fields remain in Additional Information.
- Updated `exports/employeeFormExportData.ts` to assign each current form field to one section, use deterministic reference field order and readable labels (including legacy `institue`, NSSF identity/name fields and history salary/position), retain all nested records/attachment metadata, distinguish residency, preserve false/zero/empty values, and keep the existing NSSF joining-date synchronization. Source form is not mutated; unsaved edits are still exported.
- Updated `exports/exportEmployeeForm.ts`: shared section data drives both formats; factored testable PDF HTML and Word document builders, styled numbered section bands and field/value tables, made both formats A4 with 14mm margins and 38/62 column proportions, repeated table headers, kept Word headings with following tables and prevented row splitting. Existing print/download menu handlers remain connected.
- Updated `frontend/tests/employee-form-export.test.mjs`: 7/7 passing checks cover complete form-field assignment, section/field order, future data retention, edited/nested/zero values, escaped PDF content, and actual packed DOCX XML compared with PDF headings and Khmer text. Frontend type-check, focused ESLint and targeted diff checks passed. Production build passed with existing PostCSS and chunk-size warnings.
- Installed-Edge headless preview with synthetic data verified 20 sections (17 reference plus 3 supplemental), long value wrapping, no horizontal overflow, and successful PDF print generation. Inspected top/history/payroll screenshots. Word was verified as real DOCX/XML but not visually rendered in Word. Temporary QA script, screenshots and sample PDF were removed after inspection. No real employee record was changed or exported by QA.

### 2026-11-17: employee directory header overlapping edit form fixed

- User clarified the unwanted element was the directory table header showing across the edit employee form. Initial interpretation incorrectly removed the Resident checkbox; that change was fully reversed.
- `frontend/src/features/employees-hr/employees/components/AddEmployeeModal.tsx` used `z-60`, which is absent from the Tailwind 3 configured scale. Replaced with `z-[60]` to establish a stacking context above the directory's sticky `z-10` table header. Preserved existing export/scroll control changes.
- Focused ESLint and targeted diff checks passed. Full Vite build was blocked at config loading by sandbox `spawn EPERM`; no browser visual verification performed.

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
