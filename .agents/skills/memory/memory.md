# HRM System Project Memory

## Purpose and User Preferences

- Maintain detailed, durable project knowledge so a different agent can continue work without reading the conversation.
- Record project goals, decisions, exact file changes, commands, verification evidence, failures, blockers, and next actions as work happens.
- Work in the `hrmsystem` project only unless the user explicitly changes scope.
- Do not guess at SonarQube fixes. Obtain actual rule messages and locations before editing.
- Preserve unrelated user and agent changes. Do not revert or overwrite work merely to simplify a task.
- Never store passwords, tokens, credentials, private keys, or sensitive employee or HR data.
- Historical entries are evidence of earlier work, not proof of the current repository state. Verify files and git state before continuing.
- **CSV exports are removed across all modules** at the user's request (2026-11-16). Preserve supported PDF, XLSX, Word and JSON exports. CSV imports remain supported; do not reintroduce CSV download options.
- **Employee XLSX Import Policy**: Explicit user decision (2026-11-17): **reject existing Employee IDs and import only new employees**, rather than updating existing employees.
- **Export Format Preferences**:
  - XLSX exports use the 108-column layout (A:DC) with Title at C and English name at D.
  - Header rows alternate between `#F2F2F2` and `#DAE9F8` by section; all employee data cells are unfilled (no background color).
  - Borders on headers are thin neutral gray on all 4 sides; cells are centered horizontally and vertically with wrapping disabled (`wrapText=0`, `shrinkToFit=1`).
  - Font styling in XLSX: Poppins for headers/Latin; Khmer OS Battambang with Hanuman fallback for Khmer text.
  - Continuation rows for repeating records (banks, family, education, etc.) leave employee identity cells blank to prevent duplicate record counts.
  - PDF & Word form exports follow the 17 numbered reference sections + 3 supplemental sections with Hanuman Khmer font.
- **UI & Layout Preferences**:
  - Corner-radius preference (2026-11-16): restore the application's original mixed corner styles; do not reintroduce a global employee/self-service/sidebar radius override. Self-service uses semantic `rounded`, `rounded-lg`, `rounded-xl`, and `rounded-full` utilities.
  - Announcements promoted out of Operations to a standalone top-level Core item immediately after Self-Service in the sidebar/drawer.
  - Add/edit employee form uses "Khmer Name" and "Employee ID".

## Project Identity and Architecture

### Repository and Environment

- Local root: `C:/Users/Admin/Desktop/Working Project/hrmsystem`.
- GitHub remote: `https://github.com/OPSSolution/hrmsystem.git`.
- Platform: Windows with PowerShell / Git Bash.
- Runtime requirement: Node.js 20 or newer (currently running Node.js v24.22.1).
- Architecture: npm workspaces monorepo containing `frontend` (Vite + React) and `backend` (Express + TypeScript + Prisma).

### Frontend Architecture

- Manifest: `frontend/package.json` (React 19, TypeScript, Vite 6, Tailwind CSS 3, Redux Toolkit, React Router DOM 7, Radix UI primitives, Recharts, i18next).
- Component & Design System:
  - Radix UI primitives combined with Tailwind utility classes in `frontend/src/shared/components/` (`button`, `dialog`, `dropdown-menu`, `popover`, `select`, `tabs`, `DataTable`, `PageHeader`, `StatusBadge`, `filter-toolbar`).
  - Navigation: `frontend/src/components/layout/topbar/constants.ts` defines static `DRAWER_GROUPS` (Core, Workforce, Operations, Mission Management & CRM, Insights, System).
  - Router: `frontend/src/router/config.tsx` with lazy-loaded code-split modules, `ProtectedRoute`, and `RequireModule` permission guards.
  - Internationalization: English and Khmer (EN/KH) supported via `i18next`.

### Backend Architecture

- Manifest: `backend/package.json` (TypeScript, Express 5, Prisma 6, PostgreSQL, Zod, Jest 30, Supertest, ioRedis, AWS SDK S3, Nodemailer, Jose JWT).
- Architecture Pattern: Clean modular domain pattern under `backend/modules/<domain>/`:
  - `controllers/`: HTTP request handling, input extraction, and response formatting.
  - `validators/`: Zod schema validation for request bodies, queries, and params.
  - `services/`: Core domain business logic and cross-module coordination.
  - `repositories/`: Database data access layer utilizing Prisma client.
  - `policies/` & `guards/`: Fine-grained authorization, branch scoping, and ownership checks.
  - `routes/`: Express router mounting and middleware chaining.
- Multi-tenancy & Isolation: Central `branches` model provides multi-company/branch scoping across almost all business entities, reinforced by PostgreSQL Row Level Security (RLS).
- API Routing: Both `/api` and `/api/v1` mount the root router (`backend/routes/index.ts`).

## Development and Verification Commands

### Whole-Project Commands (Root)

- `npm run dev` — Run both frontend and backend concurrently.
- `npm run build` — Build both workspaces (frontend build + backend prisma generate & build).
- `npm run type:all` — Type-check both workspaces (`tsc --noEmit`).
- `npm run lint` — Lint the frontend workspace.
- `npm run test:e2e:frontend` — Run Playwright frontend end-to-end tests.
- `npm run test:modules` — Run modular test runner script.
- `npm run check:lines` — Check file line count limits.

### Frontend Commands (`frontend/`)

- `npm run dev` / `npm run dev:frontend` — Start Vite development server.
- `npm run build` / `npm run build:frontend` — Build frontend production bundle.
- `npm run type-check` / `npm run type:client` — Run TypeScript type checking.
- `npm run lint` — Run ESLint across `src/`.
- `npm run test` — Run Node.js native test runner (`node --experimental-vm-modules --test tests/*.test.mjs`).
- `npm run check:i18n` — Verify translation key parity between English and Khmer.

### Backend Commands (`backend/`)

- `npm run dev` / `npm run dev:backend` — Start backend dev server with `tsx watch`.
- `npm run build` / `npm run build:backend` — Generate Prisma client and compile TypeScript.
- `npm run type-check` / `npm run type:server` — Run backend TypeScript type checking.
- `npm run test:employees` — Run employee domain Jest test suite.
- `npm run test:http` — Run full HTTP API test suite.
- `npm run test:auth` — Run authentication test suite.
- `npm run test:relations` — Run employee relations test suite.
- `npm run prisma:generate` — Re-generate Prisma Client.
- `npm run prisma:migrate` — Apply pending database migrations.
- `npm run prisma:studio` — Open Prisma Studio database GUI.

## Installed Skills and Usage

Project skills are stored under `.agents/skills/`:
- `schema-analyzer`: Deep database catalog of all 80+ Prisma models across 14 domains, relations, fields, and queries.
- `memory`: Maintain this detailed project knowledge base and durable work log.
- `ui-generator`: Generate or refine UI using existing project conventions.
- `code-analyzer`: Trace architecture, behavior, dependencies, and impact without editing by default.
- `code-reviewer`: Review changes with severity-ordered, evidence-based findings.
- `live-coding`: Implement changes in small verified iterations with optional live preview.
- `sonarqube-fixer`: Retrieve actual findings, fix root causes, run checks, and avoid suppressing legitimate issues.

If newly installed skills do not appear in the interactive slash menu, run `/reload` while idle.

## Comprehensive End-to-End Feature & Domain Matrix

| # | Domain / Feature | Frontend Path & Drawer Group | Key UI Capabilities | Backend Routes & Services | Database Models | Permissions & Rules |
|---|---|---|---|---|---|---|
| **1** | **Auth & Access Management** | `/login`, `/forgot-password`, `/reset-password` | Viewport-fitted responsive cards, 6-col OTP input, WebAuthn passkeys, role refresh | `/api/v1/auth`, `/api/v1/auth/admin` | `users`, `sessions`, `app_roles`, `user_role_assignments`, `email_otps`, `webauthn_*` | Granular `app_roles` with 25+ booleans, module allowlist, resilient background polling |
| **2** | **Organization & Structure** | `/branches` (System), `/org-chart` (Workforce), `/unity-apps` (Operations) | Company profile, work locations, geofencing radii, interactive org chart, Unity apps | `/api/v1/organization` | `branches`, `work_locations`, `departments`, `positions`, `divisions`, `employee_types`, `employee_levels`, `contract_types`, `job_statuses` | Branch-scoped hierarchy; self-parenting prevention; work-site auto-checkout settings |
| **3** | **Employees & Self-Service** | `/employees` (Core), `/employees/settings`, `/employees/:id`, `/self-service` (Core) | Directory table/grid, 108-col XLSX export & import, PDF/Word forms, profile view, check-in/out with reason, My Attendance, My Leaves, My Payroll | `/api/v1/employees` | `employees` (100+ fields), `employee_settings`, `employee_field_settings`, `employee_rate_items` | **Reject existing IDs on import (new only)**; no CSV exports; Hanuman font; salary masking |
| **4** | **Employee Relations & Performance** | `/change-statuses` (Core), `/warnings` (Core), `/complaints` (Core), `/performance` (Workforce) | 2000px movements table, disciplinary warnings & PIP, confidential anonymous complaints, quarterly performance reviews | `/api/v1/hr` | `employee_movements`, `disciplinary_records`, `warning_types`, `complaints_suggestions`, `performance_goals`, `performance_reviews` | Confidential complaints (`show_identity`); movement audit trail; warning alert intervals |
| **5** | **Onboarding & Offboarding Lifecycle** | `/onboarding` (Workforce), `/onboarding-checklist`, `/offboard`, `/exit` (Core), `/exit/settings` | New hire stage pipeline, task checklists, offboarding clearances, termination/resignation records, severance calculation | `/api/v1/onboarding`, `/api/v1/offboarding` | `onboarding_requests`, `onboarding_checklist_tasks`, `onboarding_documents`, `offboarding_requests`, `offboarding_tasks`, `employee_exits`, `exit_types` | Candidate hire handoff creates onboarding; offboarding task clearance connects to IT assets |
| **6** | **Recruitment & Hiring** | `/hire` (Workforce), `/hire/candidates/:id` | Job postings, hiring requests with 4-level approval, candidate pipeline/detail, interview ratings, offer letters, employment contracts | `/api/v1/recruitment` | `hiring_requests`, `job_postings`, `job_description_templates`, `candidates`, `candidate_applications`, `candidate_approvals`, `interviews`, `offer_letters`, `employment_contracts` | 4-level hiring approval; 3-level contract approval (HR, Director, Chairwoman); candidate handoff |
| **7** | **Time & Attendance, Scheduling & Terminals** | `/attendance` (Workforce), `/terminal/devices`, `/terminal/clock-locations`, `/terminal/employee-on-devices` | Punch logs, monthly matrix, shift management, weekly templates, ZKTeco ADMS device sync, mobile device UUID registration | `/api/v1/attendance`, `/api/v1/terminal`, `/api/v1/iclock` | `attendance_records`, `shifts`, `shift_assignments`, `schedule_templates`, `schedule_template_assignments`, `overtime_records`, `time_requests`, `biometric_devices`, `biometric_raw_logs`, `terminal_device_identifications` | ZKTeco ADMS push protocol; raw punch processing; auto-checkout; GPS geofence checks |
| **8** | **Leave Management & Holidays** | `/leave` (Workforce), `/holidays` (Workforce) | Leave application, balance calculation, team calendar, holiday copy-year, sequential multi-stage approval flows | `/api/v1/leaves`, `/api/v1/holidays` | `leave_requests`, `leave_types`, `leave_type_policies`, `leave_entitlement_rules`, `leave_approval_flows`, `leave_approval_groups`, `holidays`, `holiday_types` | Fractional day rules (480-min shift baseline); sequential reviewers; idempotency-key cache invalidation |
| **9** | **Missions & Working Outside** | `/missions` (Mission CRM), `/missions/create`, `/working-outside` (Mission CRM) | Official mission assignments, team missions, working outside requests with GPS coordinates, address & photo proof | `/api/v1/missions`, `/api/v1/working-outside` | `missions`, `working_outside` | Off-site punch sync with attendance; mission team member assignment |
| **10** | **Payroll, Finance, Benefits & Work Logs** | `/payroll-module` (Operations), `/payroll-approval`, `/finance`, `/benefits`, `/work-logs` | Salary records, payroll batch runs & approval, branch expenses & budget limits, employee benefit plans, activity work logs | `/api/v1/payroll`, `/api/v1/finance`, `/api/v1/benefits`, `/api/v1/work-logs` | `payroll_runs`, `payroll_records`, `payroll_approvals`, `branch_payroll_policies`, `expense_records`, `branch_finance_policies`, `benefit_plans`, `benefit_enrollments`, `work_logs` | Multi-tier payroll approval; branch budget limits; employee self-enrollment in benefits |
| **11** | **Meeting Rooms & Training Logistics** | `/meeting-rooms` (Workforce), `/training` (Workforce) | Conference room directory, capacity/amenities, visual booking calendar, conflict prevention, training courses & attendee tracking | `/api/v1/hr` (meetings-training) | `meeting_rooms`, `room_bookings`, `training_courses`, `training_enrollments` | Conflict detection on overlapping booking times; idempotency key on room bookings |
| **12** | **IT Assets & Tool Directory** | `/it-management` / `/assets` (Operations), `/tools` (Operations) | Hardware/software inventory, asset tags, assignment to employees, serial numbers, condition, tool permissions | `/api/v1/it/assets`, `/api/v1/it/tickets`, `/api/v1/tools` | `it_assets`, `it_tickets`, `tools`, `tool_assignments`, `tool_usages` | Asset clearance on offboarding; branch isolation; tool employee assignments |
| **13** | **Documents & Storage** | `/documents` (Operations) | Document repository, folder hierarchy, versioning, tag search, download tracking | `/api/v1/storage`, `/api/v1/documents`, `/api/v1/document-folders` | `documents`, `document_folders` | Pre-signed S3 upload/download URLs; ownership access guards |
| **14** | **Notifications & Announcements** | `/announcements` (Core), `/notifications` (System), TopBar dropdown | Broadcast announcements with audience filter (All Employees, Management), priority badges, Telegram reminders, push tokens | `/api/v1/announcements`, `/api/v1/notifications`, `/api/v1/notifications/telegram` | `announcements`, `announcement_acknowledgements`, `notifications`, `fcm_tokens`, `telegram_reminder_deliveries` | Dedicated Core navigation; Telegram bot queue with deduplication; FCM token registration |
| **15** | **Dashboards, Analytics & Reports** | `/dashboard` (Core), `/analytics` (Core), `/reports` (Insights) | KPI summary cards, Recharts visualizations, workforce analytics, consolidated reports (attendance, leaves, payroll, headcount) | `/api/v1/dashboard`, `/api/v1/analytics` | Aggregates across `employees`, `attendance_records`, `leave_requests`, `payroll_records`, etc. | Branch-scoped filtering; invalid date prevention; executive summary vs. self-service |
| **16** | **Master Reference Data & Tools** | Cached lookups across all forms | Dropdown lookups for branches, sites, departments, positions, levels, leave types, shifts, etc. | `/api/v1/reference`, `/api/v1/tools` | All master organization & system definition tables | In-memory and Redis cached responses; automatic cache invalidation on entity mutations |
| **17** | **System Administration, Audit & Recycle Bin** | `/admin` (System), `/audit-log` (Insights), `/recycle-bin` (System), `/settings` | User account CRUD, role assignments, immutable audit trail with JSON metadata, soft-delete restoration / permanent purge | `/api/v1/settings`, `/api/v1/audit-logs`, `/api/v1/recycle-bin`, `/api/v1/health` | `audit_logs`, `system_settings`, `users`, `app_roles` | Admin-only guards; audit trail captures actor, action, and payload changes; readiness probes |

### Cross-Module Business Flows

- Recruitment to employment: job/hiring request → candidate/application/interview/approval → offer/contract → candidate hire handoff → employee and onboarding request/documents/checklist.
- Employee daily work: organization assignment and schedule → web/biometric/working-outside attendance → time requests/overtime → dashboards and reports.
- Leave: employee request and server calculation → scoped sequential approval and decision history → list/balance visibility and cache invalidation.
- Lifecycle asset return: offboarding request → offboarding tasks → IT asset-clearance completion.
- Company communication: notifications/announcements and Telegram/FCM delivery consume branch, user, and employee context.
- Governance: authenticated module/branch/owner permissions, validation, audit history, soft deletion, and recycle-bin behavior cut across domains.

### External & Hardware Integrations Reference

- **Biometric Terminals (ZKTeco ADMS / iClock)**: Push-protocol handshake, command delivery, raw punch processing (`biometric_raw_logs` -> `attendance_records`), and PIN/terminal mapping.
- **WebAuthn Passkeys**: Browser-native biometric and security key authentication for both auth users and employee self-service.
- **Telegram Bot Reminders**: Automated employee attendance and check-in reminder queue with idempotency tracking.
- **Firebase Cloud Messaging (FCM)**: Push notification token registration and web push notifications.
- **AWS S3 Object Storage**: Pre-signed upload/download URL generation with strict security guards and ownership verification.
- **Custom Export Engines**:
  - 108-column XLSX generator utilizing streaming XML ZIP archives with custom styling.
  - Printable A4 PDF generator via isolated iframe with embedded Hanuman Khmer WOFF2 fonts.
  - DOCX Word generator via `docx` library with complex-script typography settings.

## Detailed Work Log

### 2026-11-17: Change Status modal CONTRACT INFO section separated

- At the user's request, separated Contract Type out of `CHANGE STATUS INFO` into a dedicated `CONTRACT INFO` section in the Change Status modal (`CreateChangeStatusModal.tsx` and `EditMovementInfoModal.tsx`).
- Created `ChangeStatusContractFields.tsx`: renders `CONTRACT INFO` heading, `Contract Type *`, `Start Date *`, `End Date *`, and `Rate After Contract` (`[ USD | 230 | Monthly v ]`) matching the user reference screenshot.
- Auto-calculation: when `Contract Type` or `Start Date` changes, dynamically computes `End Date` via `calculateContractEndDate(start, months)` (e.g., `1-YEAR FDC` starting `17/11/2026` auto-calculates end date `16/11/2027`). Clears end date for permanent/UDC contracts.
- Updated `ChangeStatusCompFields.tsx`: removed embedded `Contract Type` and `Salary After Probation ($)` so compensation fields focus on `Supervisor Name`, `Head of Div. / Depart.`, `Salary Type`, `Salary Rate`, and `Remark`.
- Updated `ChangeStatusInfoSection.tsx`: renders `CHANGE STATUS INFO` followed by a separator and `CONTRACT INFO` with full two-way data binding.
- Updated `useChangeStatusFields.ts`, `useChangeStatusForm.ts`, `changeStatusSubmit.ts`, and `useEditMovementForm.ts`: added `contractStartDate`, `contractEndDate`, `salaryAfterCurrency`, and `salaryAfterFreq` to state, initialization from employee/movement, and payload submission.
- Added `frontend/tests/change-status-contract-info.test.mjs` (4 tests).
- Verification passed: `npm --prefix frontend run type-check` (tsc exited 0), ESLint on all changed files (exited 0), and 14/14 unit tests passed.

### 2026-11-17: Change Status name normalized (removed 'es' suffix)

- At the user's request, removed the plural "es" from "Change Statuses" across the feature to standardize on "Change Status", matching the existing navigation label in `frontend/src/components/layout/topbar/constants.ts`.
- `MovementsHeader.tsx`: page title `h1` and primary action button updated from `Change Statuses` to `Change Status`; title styling updated from `text-xl font-normal text-foreground tracking-tight` to `text-2xl font-semibold tracking-tight text-foreground sm:text-3xl` to match the bold title typography of the employee page.
- `MovementsTableRowMenu.tsx`: updated delete action label from `Delete this Change Statuses` to `Delete this Change Status`.
- `ImportChangeStatusModal.tsx`: header updated to `Import Employee Change Status`.
- `ChangeStatusSettingPage.tsx`: back link updated to `Back to Change Status`.
- `exportMovementsPDF.ts` and `exportMovementsXLSX.ts`: default title updated to `Employee Change Status Report`, worksheet name and export filename standardized to `Change Status` / `employee_change_status_*.xlsx`.
- `frontend/src/i18n/local/en/ui.ts` & `frontend/src/i18n/local/km/ui.ts`: registered translations for `ui.Import Employee Change Status`, `ui.Delete this Change Status`, and `ui.Back to Change Status`.
- `frontend/tests/movements-header.test.mjs`: updated test to assert `$ui("Change Status")` and verify absence of `$ui("Change Statuses")`.
- Verification passed: `npm --prefix frontend run type-check` (tsc exited 0), focused ESLint on all changed files (exited 0), and 10/10 status-changes unit tests passed (`movements-header.test.mjs`, `change-status-table-selection.test.mjs`, `global-filter-toolbar.test.mjs`). Target diff checks passed without formatting regressions.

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

### 2026-11-19: Exit and Change Status row heights matched

- At the user's request, increased the Exit records table sizing and aligned both its typography and exact row height with Change Status using the project's `modern-web-guidance`, `ui-generator`, `code-analyzer`, and `live-coding` skills.
- Updated `frontend/src/features/recruitment-onboarding/offboarding/exits/components/ExitTable.tsx` and `ExitTableRow.tsx`: both tables use a 2000px minimum width, 14px header/row text, 14px vertical and 16px horizontal cell padding, muted headers, and 32px avatars. Exit's company, employment-type, site, contract-period, and rate metadata now renders inline beside its primary values rather than on second lines, reducing each Exit row from 79px to the same 61px height as Change Status without removing fields or reducing text size.
- Extended `frontend/tests/exit-global-controls.test.mjs` with sizing and single-line metadata regression checks. Final verification passed: 4/4 focused tests, frontend `npm run type-check`, focused ESLint for both table components, targeted `git diff --check`, and frontend production `npm run build` (3,008 modules; existing nonblocking PostCSS `from` and large-chunk warnings).
- Installed-Chrome Playwright rendered the real `/change-statuses` and `/exit` routes with mocked APIs and fictional records. Both tables had exactly 61px row height, 14px text, and 14px cell padding. Neither route had document overflow at 1806px or 390px, and no browser page errors occurred. Screenshot inspected; temporary script/screenshot and all four preview processes on ports 4178-4181 were removed after verification. No real records were read or written.
- Applied the `single-line-overflow` guidance by preserving full values in the DOM and using horizontal table overflow rather than wrapping metadata into taller rows. Other concurrent Exit modal, memory, and Change Status worktree changes were preserved and are not part of this task.

### 2026-11-19: SonarQube maintainability and line-count inspection

- At the user's request, applied `sonarqube-fixer` and `code-analyzer` to inspect line-count, lint, SonarQube quality, and maintainability without changing production or test source files.
- Verification: root `npm run lint` passed. Root `npm run check:lines` failed: 62 files exceed 250 non-empty lines and 113 files are in the 201-250 warning range. The script scanned 2,986 files / 315,279 non-empty lines. Largest offenders include both 9,409-line translation catalogs, `LeaveSettingsView.tsx` (1,088), `CandidateDetail.tsx` (1,010), `EmployeeOnDevicesTab.tsx` (784), `LeaveEntitlementRulesTabContent.tsx` (704), `JobDescriptionFormFields.tsx` (690), and `scheduleDisplayUtils.ts` (674).
- Authenticated SonarQube API query for `hrmsystem-staging` found 3,599 open maintainability issues: 7 BLOCKER, 242 HIGH, 1,346 MEDIUM, and 2,004 LOW. Quality gate is ERROR: new coverage 0% (required 80), new violations 396 (required 0); new duplicated-lines density 2.86772% passes the 3% threshold. Cognitive complexity S3776 accounts for 211 findings (208 TypeScript + 3 JavaScript).
- Confirmed current-source hotspots: `frontend/src/features/attendance-scheduling/attendance-logs/utils/scheduleDisplayUtils.ts` has six S3776 findings at lines 82, 208, 243, 375, 436, and 663 (complexity 16, 16, 30, 17, 32, and 22). `useBranchMutations.ts:38` has complexity 40 plus three confirmed S4123 awaits of void `logActivity`; `useEmployeesFilters.ts` has three S3776 findings (complexity 28, 17, 16); `authStorage.ts` has two S3776 plus two S3735 findings; `contractService.ts` has six S3735 `void logActivity` findings. `frontend/src/lib/audit.ts:68-121` confirms `logActivity` returns void and handles its own API promise.
- Seven Sonar blockers are test-quality findings: status-only Supertest cases in dashboard analytics line 62 and employee live database lines 110/113/116; `backend/tests/unit/utils.test.ts` contains no registered tests; `auth.e2e.test.mjs` delegates tests through `authContract` (likely indirect-detection false positive); and the relations line-96 finding does not match the current asserted source and may be stale.
- The two Exit table files currently have seven server findings: one S3776 complexity-16 in `ExitTableRow.tsx:51`, three S3358 nested ternaries, S7781 replaceAll, S7773 Number.isNaN, and S9011 missing button type in `ExitTable.tsx:72`.
- Fresh Sonar CLI analysis was attempted on five focused files in DEEP and STANDARD modes. Both failed because server-side Vortex returned 404; secrets analysis found zero issues but this is not a successful maintainability scan. No findings were claimed closed and no new server analysis was uploaded.
- Recommended fix order: address confirmed status-only/empty test blockers, then scheduleDisplayUtils and useBranchMutations complexity, then useEmployeesFilters/authStorage, then split oversized page components and translation catalogs. Re-run a supported scanner after fixes.

### 2026-11-19: Edit Change Status request loop and date pattern fixed

- User reported Chrome's `Pattern attribute value [0-9/]* is not a valid regular expression` and hundreds of `ERR_INSUFFICIENT_RESOURCES` reference requests after clicking Edit Change Status.
- Fixed all three HTML date patterns by escaping slash for the browser's Unicode `v`-mode validator: `frontend/src/components/common/DatePickerDMY.tsx` and two inputs in `frontend/src/features/employees-hr/status-changes/components/filters/MovementsDateRangeFilter.tsx` now use `pattern="[0-9\/]*"`.
- Confirmed the request-loop root cause in `frontend/src/features/employees-hr/employees/components/change-status/useChangeStatusMasterData.ts`: Edit omits `branches`, so its default empty array changed identity every render. The fetch effect depended on `branches`, causing six reference requests followed by state updates and another effect cycle. Split branch-prop synchronization from reference fetching; fetches now depend only on `isOpen` and stable reload callbacks.
- Added `frontend/tests/change-status-request-loop.test.mjs` for Unicode pattern validity and stable reference-fetch dependencies. Final verification: 47/47 Change Status tests, frontend TypeScript check, focused ESLint, targeted diff checks, and production Vite build (3,008 modules; existing PostCSS/chunk warnings) passed.
- Installed-Chrome Playwright clicked the real Change Status row action and Edit action with mocked APIs. During two seconds after opening Edit, requests were bounded to 11 total: branches 1, divisions 2, departments 2, positions 1, employee levels 1, work locations 1, contract types 1, approval options 1, rate items 1. Division/department have two legitimate one-time consumers (master data and head selector). No `ERR_INSUFFICIENT_RESOURCES`, invalid-pattern console messages, or page errors occurred; all three patterns compiled with browser `v` mode. Screenshot inspected; preview processes and temporary QA artifacts removed. No real records were read or written.
- Other concurrent Change Status, Exit, and memory worktree changes were preserved.

### 2026-11-19: Change Status Excel preserves every movement contract

- At the user's request, corrected Change Status Excel export so multiple employment movements for one employee retain each movement's own Contract Info without changing the established export layout or workbook generator.
- Updated `frontend/src/features/employees-hr/status-changes/exports/exportMovementsXLSX.ts`: `Status Type` uses the saved movement title; contract start/end dates prefer each movement's `new_values` (`contract_start_date`/`contract_effective_date`, `contract_end_date`/`fdc_end_date`) before employee fallback. Explicit null end dates remain `Ongoing` instead of incorrectly reusing the employee's current end date. Salary and rate-after values now also read canonical `basic_salary`/`contract_rate` and `contract_rate_after` aliases.
- Added `frontend/tests/change-status-xlsx-contract-history.test.mjs`: two movements for one fictional employee produce two rows with distinct titles, FDC/UDC contract types, separate dates, salaries, and rate-after values; the empty-record layout remains intact.
- Verification passed: 49/49 Change Status tests, focused ESLint, targeted diff checks, and production Vite build (3,009 modules; existing PostCSS/chunk warnings). Full frontend type-check is blocked by unrelated concurrent `setTransitionsOn` missing-name errors in `AddEmployeeModal.tsx:67`, `CreateChangeStatusModal.tsx:55`, and `EditMovementInfoModal.tsx:54`; those files were not changed for this export task.
- Installed-Chrome Playwright exported a real XLSX from `/change-statuses` using two mocked movements for one employee. ZIP/XML inspection confirmed one header plus two movement rows, `First Contract` and `Second Contract`, contract periods `01/01/2025 - 31/12/2025` and `01/01/2026 - Ongoing`, and values 500/600 and 700/800. No browser errors occurred; temporary workbook/script and preview process removed. No real employee records were read or written.
- Other concurrent worktree changes were preserved.

### 2026-11-19: Employee XLSX Join and movement contract history

- User clarified that the employee full-form XLSX must keep Joining Info from the original Join movement and list every non-Join employment movement in Contract Info using the existing Family/Education/Achievement grouped-cell style without changing columns.
- Added `frontend/src/features/employees-hr/employees/exports/employeeFormXlsxMovements.ts`: orders movements by effective/creation date and ID, finds the Join snapshot, and maps all non-Join movement contract values with aliases. Explicit null end dates remain `Ongoing`.
- Updated `employeeFormXlsxData.ts`: Joining Info now prefers Join `new_values` for joining date, division, department, BU, site, position, employment type/level, manager, head, salary, and payroll structure. Contract Info uses `groupedRecordValues()` for all non-Join movements in the existing six columns; no movements retains the previous scalar export. One employee remains one worksheet row and 108 columns.
- Updated `exportEmployeesXLSX.ts` to fetch all movements and attach them by employee ID. Updated `AddEmployeeExportMenu.tsx` to attach movements by employee ID/code for Edit Employee Excel exports. Existing XLSX template, headers, fills, fonts, merges, typed cells, wrapped styles, and dynamic row heights are unchanged.
- Updated `components/import/fullFormImport.ts` so grouped Contract Info re-imports the latest movement as the employee's current contract; open-ended markers become blank end dates. Contract fields are read section-aware, including the existing `End Date` header label.
- Extended `frontend/tests/employee-form-xlsx.test.mjs` and `employee-full-form-import.test.mjs`: original Join values remain while two movements appear as `1.` and `2.` in the same cells; directory movement attachment works; round-trip import selects the latest FDC contract while preserving the original Joining Info. Final verification: 28/28 employee XLSX/import tests, frontend `npm run type-check`, focused ESLint, targeted diff checks, and production Vite build (3,008 modules; existing PostCSS/chunk warnings) passed.
- Installed-Chrome Playwright exported real workbooks from both Employee Directory and Edit Employee using a fictional employee with Join plus two movements. Both files had one employee row, 108 columns, Original Division in Joining Info, `1. UDC\n2. FDC`, `1. 2021-02-01\n2. 2022-03-01`, `1. Ongoing\n2. 2023-02-28`, and grouped salary/rate/remark values. No browser errors; temporary files and preview process removed. No real employee records were read or written.
- Other concurrent worktree changes were preserved.

### 2026-11-19: Attendance export menu Sonar S6660 fix

- User requested SonarQube remediation in `frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceExportMenu.tsx` and supplied the lone-if-in-else feedback. Used `sonarqube-fixer`, consulted `modern-web-guidance` menu guide, and used run/browser verification. No menu redesign was needed for this logic-only change.
- Authenticated `sonar api get` query scoped to the exact component on configured `hrmsystem-staging` returned one open finding: `typescript:S6660`, MAJOR / maintainability MEDIUM, issue `a22ac644-bb65-4264-9665-b7334154cae9`, server line 57, message `'If' statement should not be the only statement in 'else' block`.
- Flattened the records/matrix PDF and XLSX branches into `else if` at current lines 56-59, removing the redundant branch comment. Summary/live handling, export arguments, awaited XLSX operation, loading cleanup, and existing UI styling are unchanged. Only this source file was edited; concurrent worktree edits including AttendanceHeader.tsx were preserved.
- Verification: frontend `node --test --test-name-pattern="AttendanceExportMenu" tests/export-formats.test.mjs` passed 1/1; `npm run type-check`, focused ESLint with max-warnings 0, `npm run build` (3,008 modules; existing PostCSS and >1000 kB chunk warnings), and focused `git diff --check` passed. An ephemeral TypeScript-AST harness confirmed no lone-if-in-else remains and all 16 combinations of records/matrix/summary/live, PDF/XLSX, and two/four-punch mode dispatch exactly once with unchanged arguments and loading state reset.
- Actual Vite dev app at local port 4319 was driven using installed-Chrome Playwright with mocked APIs and fictional data: XLSX downloaded as a valid PK ZIP workbook (6,605 bytes); PDF popup contained the fictional record; filtering to no results produced the expected empty PDF; mobile menu actions remained available and outside-click dismissal worked. No console or page errors on final run. Initial harness failures were API mock matching source modules, an icon-augmented accessible button name, and selecting a search input by the textbox role; corrected to `/api/v1/` mocks, trigger title, and input placeholder.
- Inspected 1440x900 and 390x844 screenshots. Existing right-aligned mobile dropdown clips its left edge; this is unrelated to the changed dispatch branch and was reported but not modified.
- Focused `sonar analyze --file frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceExportMenu.tsx --project hrmsystem-staging --depth STANDARD --format json` failed because Vortex returned HTTP 404 Resource not found. No successful server maintainability rescan occurred and the issue is not claimed closed remotely; rerun a supported scanner to confirm closure.
- Temporary browser script/screenshots removed and the session-started Vite task stopped. No real HR data or backend records were read or written.

### 2026-11-19: Attendance date picker Sonar S3358 fix

- User requested SonarQube-based review/fix of `frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceDateRangePicker.tsx`. Used sonarqube-fixer and searched modern-web-guidance for date/calendar pickers; no guide-driven UI or date-library changes applied because the finding only concerns conditional structure.
- Authenticated exact-component API query on `hrmsystem-staging` returned one open finding: `typescript:S3358`, MAJOR / maintainability MEDIUM, issue `c49c093d-64ef-4886-b903-f70bc8165535`, server lines 47-49, message `Extract this nested ternary operation into an independent statement.`
- Replaced the nested display-label ternary at current lines 47-52 with a default today label and `if (currentBounds)` containing a single non-nested conditional for one day versus a range. Existing DD/MM/YYYY formatting, fallback, date calculations, event handlers, props, styles, and modal behavior are unchanged. Only the target source file was changed; unrelated concurrent attendance and leave edits were preserved.
- Local verification passed: frontend type-check; focused ESLint with max-warnings 0; `node --test tests/date-placeholder-format.test.mjs tests/attendance-global-filter-toolbar.test.mjs` 8/8; production build 3,008 modules with existing PostCSS/chunk-size warnings; targeted git diff --check. Ephemeral TypeScript AST check found no nested ternary and executed the actual label statements for six cases: no bounds, same day, range, cross-month range, cross-year range, and leap day.
- Actual Vite dev app on local port 4320 was exercised in installed Chrome using fictional API mocks: today label, previous/next day, apply 01/11/2026-07/11/2026, shift to 25/10/2026-31/10/2026 and back, discard uncommitted edits, reset with Today preset, mobile opening and outside dismissal all passed. Final run had zero page/console errors. First run hit transient Chrome ERR_NETWORK_CHANGED during module loading; verified the module returned HTTP 200 and reran successfully. Desktop 1440x900 and mobile 390x844 screenshots were inspected (captured during the existing opening animation). No real HR records were accessed or written.
- `sonar analyze --file frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceDateRangePicker.tsx --project hrmsystem-staging --depth STANDARD --format json` failed with server Vortex HTTP 404 Resource not found. This is not a successful maintainability rescan and server issue closure remains unverified; rerun with a supported scanner.
- Session-started Vite task stopped and temporary browser script/screenshots removed after verification.

### 2026-11-19: Attendance Logs Sonar fixes and five-file line-limit refactor

Approved scope: fix 10 actual page Sonar findings and split five Attendance Logs files above250 nonempty lines, preserving behavior. Source root below is frontend/src/features/attendance-scheduling/attendance-logs/.

Implementation:
- page.tsx: consolidated auth imports (S3863 x2), Math.max index fallback (S7766 x1), explicit role/render branches (S3358 x6), reduced orchestration complexity (S3776, originally30 versus limit15). Added hooks/useAttendancePageNavigation.ts, hooks/useAttendanceTimeRequests.ts, components/AttendancePageContent.tsx. Preserved unconditional hooks, permission/role priorities, URL/event cleanup, keyed forms, loading/privacy/form/detail precedence, refresh order, optimistic delete and action=new-log.
- utils/scheduleDisplayUtils.ts retains record resolution/enrichment. Added utils/scheduleCache.ts, utils/shiftScheduleUtils.ts, utils/employeeDailySchedule.ts, utils/scheduleTypes.ts. One cache/pending-promise state; all14 original named declarations compared and unchanged. Updated hooks/attendanceCalendarExpansion.ts, components/time-requests/TimeRequestDetailContent.tsx, ../schedule-templates/useScheduleTemplates.ts and frontend/src/features/attendance-scheduling/index.ts public exports. No compatibility shims in original utility.
- hooks/useAttendanceFilters.ts uses hooks/useAttendanceFilterPersistence.ts, hooks/useAttendanceFilterUrlState.ts and hooks/attendanceRecordSelection.ts. Preserved storage keys/legacy validation, memo dependencies, first-mount exception, URL/clamping, CSV/site/name matching differences, division-only expansion, bounded absence generation and all-dates record-only selection.
- hooks/useCreateTimeLog.ts uses hooks/useTimeLogEmployeeSchedule.ts for employee branch/BU, sites and start/grace loading. Preserved distinct shift-note/location/branch/working-hour precedence/defaults/cancellation, prefills/punch switching, initial/fixed employee and awaited save callback. Added stable setWorkStartTime effect dependency to pass exhaustive-deps.
- components/AttendanceCardItem.tsx uses new components/AttendanceCardPunches.tsx with explicit appearance branches. Retained status/holiday precedence, notes URL navigation, deletion eligibility, footer callbacks and bubbling.
- Added frontend/tests/attendance-page-orchestration.test.mjs (6), attendance-filter-selection.test.mjs (8), attendance-schedule-utils.test.mjs (16), attendance-time-log-card.test.mjs (25).

Counts and checks:
- Final nonempty counts: page.tsx364->147; AttendanceCardItem.tsx253->208; useAttendanceFilters.ts418->214; useCreateTimeLog.ts293->200; scheduleDisplayUtils.ts674->194. All152 Attendance Logs source files <=250. Warning above200 remains permitted. scripts/count-lines.mjs thresholds/exclusions/counting unchanged. npm run check:lines and final same-script --check invocation report56 oversized files elsewhere, outside scope.
- node --test frontend/tests/attendance-page-orchestration.test.mjs frontend/tests/attendance-filter-selection.test.mjs frontend/tests/attendance-schedule-utils.test.mjs frontend/tests/attendance-time-log-card.test.mjs:55/55 passed, final rerun included.
- npm --prefix frontend run type-check; npm --prefix frontend run lint; git diff --check:passed, including final reruns.
- npm --prefix frontend run build:passed3017 modules; existing PostCSS missing-from and large-chunk warnings.
- npm --prefix frontend test snapshot:303 total,299 passed,4 failures outside refactor: employee-authoritative-detail historical org/pay assertions; employee-full-form-import and export-formats/AddEmployeeExportMenu import.meta/transpilation issues; self-service-ui missing MobileQuickShortcutsCard.tsx. Not fixed; later concurrent test additions mean303 is historical.
- Local ESLint/SonarJS from C:/Users/Admin/AppData/Local/Temp/sonarjs-repro: page and3 page-extracted modules have zero findings for cognitive-complexity limit15, no-nested-conditional and no-duplicate-imports. Math.max tested separately. No exact complexity score claimed.
- sonar analyze --file frontend/src/features/attendance-scheduling/attendance-logs/page.tsx --project hrmsystem-staging --depth STANDARD --format json still fails Vortex HTTP404 Resource not found. Remote closure/quality gate NOT verified; retry after service recovery. Secrets-only output is not maintainability verification.

Browser evidence and limitations:
Chrome used fictional fixtures intercepted at **/api/v1/**, Vite5177 then validated production preview5178 because unrelated concurrent Leave JSX edits temporarily broke Vite. Admin: pagination/search/empty/status/page-size persistence; request detail/header/subordinate approval and refresh; both request forms/back; all5 main tabs; template/shift create overlays/back; action=new-log, employee/punch prefills, site refresh, Save & New. Employee: denied request views/custom events, fixed employee Save & New. Self-service rendered on-time8h completed-shift history. Desktop/mobile screenshots inspected. Existing RecordsTab always renders table, so actual card tested separately in Chrome with translation-only fixtures for bubbling, isolated log/edit/delete and notes URL navigation. Final admin/self-service rerun:zero page/console errors,203 observed API calls. One earlier rerun had Firebase worker evaluation failure; external dependency probes returned200 and next unmodified run passed. No Firebase changes; exact transient cause unconfirmed.
Preserved known quirks: cold reload can clamp page2 to1 before data arrives; approval calls attendance fetchData but fresh cache may prevent HTTP; existing Save & New menu pointer clipping required keyboard Enter. Privacy overlay order source-verified, not exercised with private data. No exhaustive request-loop proof claimed.
Cleanup: stopped only session5177/5178 tasks; removed only explicit Attendance QA scripts/results/logs/screenshots in .tmp; retained permanent tests. Earlier ExportMenu/DateRangePicker fixes, concurrent Attendance clock removal and Leave/i18n/tests preserved. No commits/pushes/config changes or real HR data access. Outstanding: scanner404 and separately scoped suite/line failures. Consider /run-skill-generator to capture reusable browser QA setup.

### 2026-11-19: Hierarchical Filter Dropdown parent-child positioning and responsive drill-down

- At the user's request, fixed the Filter dropdown parent-child positioning and interaction hierarchy in the shared filter component.
- Root causes: The previous filter dropdown rendered both the category list and flyout panel at the same time in an inverted, rigid two-column layout with the flyout on the left and category buttons on the right, pointing left (`ri-arrow-left-s-fill`). It lacked true parent-child anchoring, dynamic collision detection, and mobile drill-down navigation.
- Created canonical shared component `frontend/src/shared/components/ui/hierarchical-filter-dropdown.tsx`:
  - Main Filter dropdown opens directly below the parent button (`absolute left-0 top-full mt-1.5 z-50`), aligned with the left edge of the Filter button with consistent spacing.
  - Parent categories (BU, Site, Division, Department, Position, Employee Type, Employee Level) are parent menu items with right arrow indicators (`ri-arrow-right-s-line`) and count badges.
  - Hovering or clicking a parent category visibly highlights it (`bg-primary/10 text-primary font-semibold`) and displays the child submenu immediately beside that parent item.
  - Position is anchored relative to the selected parent category item (`top: topOffset`), rather than arbitrarily relative to the whole container.
  - Dynamic positioning: opens right by default (`left-full ml-1.5`), detects viewport boundaries, opens toward the left (`right-full mr-1.5`) when right space is constrained, and clamps/shifts upward (`topOffset`) when vertical space below is insufficient to eliminate clipping.
  - Seamless hover bridges (`pl-2 -ml-2` / `pr-2 -mr-2`) and hover grace timeout eliminate flickering when moving the pointer across gaps.
  - Responsive mobile drill-down navigation (< 640px): switches from horizontal submenus to a drill-down pattern with a `[ ← Back ]` button at the top to navigate between category selection and child filters without overflow.
  - Preserved all search, multi-selection checkboxes, Select All / Select All Matches, Load More, Apply, and Reset logic, and the standard blue-and-white theme.
- Updated `frontend/src/features/employees-hr/employees/components/filter/EmployeesFilterFlyoutPanel.tsx` to support optional `className` and remove hardcoded border-r, enabling seamless embedding as a floating desktop card or borderless mobile drill-down view.
- Migrated `frontend/src/features/employees-hr/employees/components/EmployeesFilterDropdown.tsx` (used in Employees Directory and Movements / Change Status) and `frontend/src/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu.tsx` (used in Attendance records, Time Requests, and Schedule Matrix) to delegate to `HierarchicalFilterDropdown`, keeping all external props 100% backward-compatible.
- Updated `useFilterFlyoutOptions.ts` to export `useAllFilterFlyoutOptions` and aliased `AttendanceFilterFlyoutPanel` to `EmployeesFilterFlyoutPanel`.
- Verification:
  - Created `frontend/tests/hierarchical-filter-dropdown.test.mjs` (8/8 tests passing).
  - Verified `frontend/tests/global-filter-toolbar.test.mjs` and `frontend/tests/attendance-global-filter-toolbar.test.mjs` (20/20 passing).
  - Full Node test suite: 328/332 passing with the same 4 pre-existing unrelated failures.
  - Frontend TypeScript type-check (`npm run type-check`) passed with 0 errors.
  - Frontend production build (`npm run build`) succeeded (3,018 modules, 30.1s).
  - Full ESLint (`npm run lint`) passed with 0 errors and 0 warnings across all source files.

### 2026-11-19: Removed Dr and Prof from Title dropdown

### 2026-11-19: Removed Other option from Gender dropdowns

### 2026-11-19: Removed Change Contract status badge from Employee directory records

### 2026-11-19: Styled Back button and added Change Status action to ViewEmployeeChangeStatusDetail

### 2026-11-19: Removed Change Status button from View Employee Change Status Detail

### 2026-11-19: Join history backfill for all employees

**Goal:** every employee's Movement tab must show their original joining details. Records created before joining history existed had no Join row at all, so the card rendered dashes.

**Diagnosis (verified against the live database):** of 148 active employees only 8 had a Join row and there were **0** non-Join movement records — i.e. no change status had ever been applied, so employee rows were never rewritten. That makes the current employee row a faithful source for the joining snapshot.

**Root causes fixed earlier in the same effort:**
- `recordInitialJoiningMovement()` (`frontend/src/features/employees-hr/status-changes/services/movementDbSync.ts`) built its snapshot from `canonicalMovementValues()`, which only copies `MOVEMENT_FIELDS`; `join_date` is deliberately not one of them, so the payload was `new_values: {}`. Now sends `{ join_date: joinDate, ...values }`.
- `movement-mutation.service.ts` create() used `input.new_values ?? { join_date }`; `??` does not fall back for an empty object, so the date was never injected. Now merges: `{ join_date: day(employee.join_date), ...(input.new_values ?? {}) }`.
- `EmployeeMovementCard.tsx` now renders a single explanatory line instead of nine `-` rows when a Join genuinely has no snapshot (new i18n key `Joining details were not recorded for this employee. Joining date: {{value0}}`).

**Backfill (new script `scripts/backfill-join-movements.mjs`):** dry-run by default, `--apply` to write. For each active employee without Join details it creates a history-only row — `movement_type: 'change_contract'`, `title: 'Join'`, `effective_date = join_date`, `previous_values: {}`, `new_values = { join_date, ...snapshot }`, `application_status: null`, `employee_delta: null`, `created_by_name: 'Join history backfill'`. Snapshot prefers the earliest existing movement's `previous_values` (real historical state) and otherwise uses the current employee row. Idempotent: reruns skip employees that already have details.

**Result:** created 140 rows. Verified: 148/148 employees have a Join row, 0 empty snapshots, 0 rows with a non-null `application_status` (nothing applied or reversible), 141 rows carry a department (the remaining 7 employees have no department on their own row). A rerun reports `create 0, fill 0, skip 148`.

**Caveat to remember:** if real change-status records are added later, the current employee row stops being a faithful join-time source. Any future backfill must prefer the earliest movement's `previous_values`, and re-running this script after change statuses exist would capture post-change values.

### 2026-11-19: Join movement corrections propagate conditionally

**Request:** mistyped employee movement (Join) details must be correctable. The correction must reach the employee's joining info, but only while the employee has no change status; once a change status owns those fields the employee row must keep the change-status values.

**Backend** `backend/modules/employee-relations/services/movement-mutation.service.ts`, `update()`:
- Previously threw `'Original Join history cannot be rewritten'`. Now a Join edit is handled by a dedicated branch before the delta logic.
- Joining date is editable: `effective_date` becomes the new `join_date` in the snapshot; `employees.join_date` follows when the record's `start_date` matched the old join date.
- Propagation gate: `changeStatusCount = count(employee_movements where employee_id = X and title <> 'Join')`. Only when it is **0** are corrections written to `employees`.
- Corrections are filtered field-by-field through `parseMovementPatch`; `JOIN_REFERENCE_FIELDS` (`branch_id`, `default_work_location_id`, `reports_to`, `head_of_department_id`) are skipped so free-text join data never guesses a reference.
- Title and movement type are preserved (`title: movement.title`, `movement_type: movement.movement_type`) so a correction never renames the Join record.
- Audit description distinguishes: "Corrected original joining details and employee joining info" vs "Corrected original joining history only; employee details already owned by a change status".

**Frontend** `.../overview/movements/editMovementService.ts`: `isJoinEdit` is computed separately; `historyOnly` still suppresses the reference-ID requirements, but `employee_changes` is now always sent for Join edits (`!historyOnly || isJoinEdit`) and the server decides whether to apply them.

**UI** `EditMovementInfoModal.tsx`: the old blanket "History-only edit…" notice is now shown only for legacy non-Join movements; Join records get "Correcting this Join record also updates the employee's joining info, unless a change status already owns those details." Two i18n keys added to en + km (`ui.Correcting this Join record…`, `ui.History-only edit…`).

**Tests:** backend relations 85/85 — new cases "correcting a Join record updates the employee joining info while no change status exists" (department/position/join_date all follow) and "correcting a Join record leaves employee details alone once a change status owns them" (employee keeps the change-status department; join_date untouched). Frontend movement-single-request 12/12 — new case asserts the Join PUT keeps title/movement_type, sends `employee_changes`, and carries the new effective date. Full frontend suite 338 tests (335 pass, 3 pre-existing unrelated); build passes; `check:i18n` 66 findings (was 67, two pre-existing misses resolved). A rolled-back DB transaction confirmed the write shape against real data without mutating it.

### 2026-11-19: Employee-to-Join sync and incomplete Join snapshot repair

**Reported:** "I updated the joining info but change status / employee movement doesn't change" and Join rows still showed blanks.

**Two real defects found by querying the live database:**

1. **9 Join snapshots were incomplete.** The first backfill only filled `new_values` when the object had *zero* keys; the 8 pre-existing Join rows had a few keys (from the old partial `canonicalMovementValues` output) but no `join_date` and no `position`, so they were skipped. `scripts/backfill-join-movements.mjs` now merges per key — stored values win (history preserved), only missing keys are added (`adds N missing field(s)` in the dry run). Applied: 9 rows completed. Verified 148/148 Join rows now have `join_date`, `position`, `contract_type`; 141 have `department` (7 employees have none); 0 have `application_status`.

2. **Employee → Join sync did not exist.** Editing joining info on the employee (profile form) updated only the `employees` row, so the Join movement record kept the old values. Added `syncJoiningHistory()` in `backend/modules/employees/services/employee-mutation.service.ts`, called inside `updateEmployee()`'s transaction: when the patch touches a `MOVEMENT_FIELDS` key or `join_date`/`start_date`, it reloads the employee row into the Join record's `new_values` (dates as `YYYY-MM-DD`), sets the record's `effective_date` from `join_date`, and skips entirely when any non-Join movement exists (a change status owns the employee row).

**Mock robustness:** replaced `NOT: { title: { equals, mode } }` in both the Join update branch (`movement-mutation.service.ts`) and `syncJoiningHistory` with `findMany` + JS filter, because the shared test store does not implement Prisma `NOT`.

**Frontend staleness:** `JoiningInfoTab.tsx` only fetched the Join snapshot on `employee.id`, so it kept stale data after an edit. It now refetches on a joining-field signature and listens for the `employee-movement-created` event.

**Unrelated fix:** `LeaveEntitlementRuleModal.tsx` had a duplicated trailing JSX block (from a concurrent edit) that broke `tsc`; removed the stray lines 244–248.

**Verification:** backend `test:relations` 85/85; new `employee.http.test` case "editing joining info refreshes the Join record while no change status exists" passes; http suite 459 pass / 3 pre-existing failures (2 role-case `STAFF` vs `Staff`, 1 attendance device). Frontend type-check + lint pass, 338 tests (335 pass, 3 pre-existing), build pass, `check:i18n` 66 findings. Backend reloaded (health 200 on 4000 and via the 3000 proxy).

### 2026-11-19: Leave Setting and Leave Type form UI modernized to Employee Form standard

### 2026-11-19: Join records are undeletable but cascade with employee deletion

**Rule requested by the user:** a Join (original joining) record must never be deleted from Change Status, but when a Super Admin deletes an employee that employee's Join and change-status records must disappear with them.

**Part 1 — already the case, now pinned:** `movement-mutation.service.ts` `remove()` throws `ConflictError('Original Join history cannot be deleted')` when `isJoin(movement.title)`. Covered by the existing delete tests.

**Part 2 — implemented:** `employee-bulk-delete.service.ts` `delete()` already soft-deletes `employees` (sets `deleted_at`/`deleted_by`, revokes role assignments, writes audit rows) but left `employee_movements` untouched, so Join/change-status rows kept pointing at a deleted employee. Added inside the same transaction:
```ts
await tx.employee_movements.updateMany({
  where: { employee_id: { in: ids }, deleted_at: null },
  data: { deleted_at: now },
});
```
Soft delete, so the audit trail survives; `employee_movements` also has `onDelete: Cascade` on `employee_id`, so a hard delete would cascade at the database level too.

**Read paths hardened** (`movement-mutation.controller.ts`): the list query now filters `employees: { deleted_at: null, ...employeeScopeWhere(access) }` and `get` requires `employees: { deleted_at: null }`, so any leftover row for a deleted employee can never be listed or opened.

**Tests:** `employee.http.test.mjs` new case "deleting an employee also removes their Join and change status history" — creates one Join + one applied transfer for the deleted employee and one Join for a surviving employee; after `POST /employees/bulk-delete` both of the deleted employee's rows are soft-deleted and the survivor is untouched. http suite 461 pass / 3 pre-existing failures; relations 85/85; backend type-check and `tsc -p tsconfig.build.json` pass; server reloaded (health 200 direct and via the 3000 proxy).

**Live data check:** 0 movements with `deleted_at is null` belong to a soft-deleted employee, so no cleanup backfill is needed for existing rows.

### 2026-11-19: Join correction reference integrity and remaining import gap

**Refinement of entry 125** (Join corrections propagate conditionally). While assessing feasibility, two defects in the first version were fixed and one gap identified.

**Defect 1 — half-applied references.** The Join branch previously skipped `branch_id`, `default_work_location_id`, `reports_to`, `head_of_department_id` (a `JOIN_REFERENCE_FIELDS` set) while still propagating their text labels (`bu_full_name`, `site`, `line_manager`, `head_of_department`). Editing the BU on a Join record therefore wrote a new label but kept the old FK. Fixed: exported `resolveJoinReferences()` from `movement-access-policy.ts` (the four resolvers without `assertContractDates`) and call it on the corrected patch, so ids and labels always move together. `JOIN_REFERENCE_FIELDS` deleted.

**Defect 2 — silent drops.** Invalid values were swallowed by a `try/catch` that skipped the field, so the user's correction was silently discarded from the employee row. Now only keys outside `MOVEMENT_FIELDS` (legacy aliases) are skipped; a known field with an invalid value throws `ValidationError` (400) naming the field.

**Defect 3 — contract dates.** `resolveJoinReferences` deliberately omits `assertContractDates`, which would let a correction write `contract_end_date < contract_effective_date` onto the employee row. Now `assertContractDates` is exported and called in the Join branch **only when the patch itself touches a contract date**, so an unrelated fix is never blocked by a pre-existing bad pair.

**Tests:** relations 87/87 (new: "a Join correction keeps picked references and their labels consistent" — branch change writes both `branch_id` and `bu_full_name`). http 463 pass / 3 pre-existing failures. Backend type-check + build pass, server reloaded.

**Known gap (not fixed):** only the Add Employee modal calls `recordInitialJoiningMovement`. `employee.service.importEmployees` (and any bulk import) creates employees **without** a Join record, so imported employees fall back to the employee row in Joining Info and show "Joining details were not recorded" in the Movement tab. Fix would be to record the Join row in the import path, or run `scripts/backfill-join-movements.mjs` after batch imports. The script is idempotent and safe to re-run.

### 2026-11-19: Configured Poppins (English) and Hanuman (Khmer) and increased tab text size

### 2026-11-19: Rate item rename duplicates fixed in merge and employee data

**Reported:** RATE ITEM INFO showed a duplicated row — "5th month salary" (from setup) followed by "13th month salary" (stale saved name).

**Cause:** the setup item was renamed `13th month salary` → `5th month salary`, but 18 employee rows still stored the old name in `employees.rate_items`. `mergeRateItemSettings()` had been changed earlier to append saved items whose names no longer exist in setup ("never silently drop an amount"), so the stale entry rendered as a second row.

**Code fix** (`frontend/src/features/employees-hr/employees/settings/rateItemSettings.ts`): the merge is now setup-only — active setup items in `display_order`, amounts/remarks matched by normalized name, and unmatched saved names are **not** appended. Rename duplicates are therefore impossible.

**Data fix** (new `scripts/rename-rate-item-in-employees.mjs`): `--from "<old>" --to "<new>"`, dry-run by default, `--apply` to write. Renames the stored entry in `employees.rate_items`, keeping amount and remark, and skips an employee that already has the new name so it can never duplicate. Applied for `13th month salary` → `5th month salary`: 18 rows renamed. Verified afterwards: 0 rows still hold the old name, 18 hold the new name, 0 hold both; the two employees that had amount `1` (codes 117 and 168) kept their amount.

**Tests:** new `frontend/tests/rate-item-merge.test.mjs` (3 cases) executes the real merge function: a renamed setup item renders once and falls back to the setup default instead of showing the stale row; inactive items are hidden and setup order wins; saved values override defaults and an empty setup renders nothing. `change-status-rate-items.test.mjs` assertions updated to forbid the old append. Full suite 342 tests (339 pass, 3 pre-existing), type-check/lint/build pass, `check:i18n` 66.

**Caveat:** when renaming a setup rate item, run the rename script too, otherwise that item's recorded amount silently falls back to the setup default (names no longer bridge the two sides).

### 2026-11-19: Change Status form no longer pre-fills fabricated defaults

**Reported:** the Create Change Status form showed Status Type "Promotion", an Effective Date, Employee Type and Salary Type already filled before an employee was chosen or anything was typed.

**Cause:** `useChangeStatusFields` (`frontend/src/features/employees-hr/employees/components/change-status/useChangeStatusFields.ts`) hard-coded fabricated defaults: `statusType = "Promotion"`, `effectiveDate = today`, `employeeType = "FULL-TIME"`, `salaryType = "Gross"`; `resetFields()` restored the same values. `useChangeStatusForm`'s prefill effect also invented fallbacks (`employment_type || "FULL-TIME"`, `payroll_structure || "Gross"`).

**Fix:** all four start empty, and `resetFields()` clears them. Status Type, Employee Type and Salary Type now show the picker placeholder until a real choice or a selected employee provides a value. The prefill effect uses `employment_type || employee_type || ""` and `payroll_structure || ""` — no invented fallback. Added a client-side guard `if (!fields.effectiveDate) … "Please select an effective date."`, because an empty date is now possible.

**Note on the date field:** the shared `DatePickerDMY` intentionally shows today's date as a MUTED placeholder (`getCurrentDmyDatePlaceholder()`), which is pinned by `frontend/tests/date-placeholder-format.test.mjs`. It therefore *looks* like a value but is a grey template; typing/focusing turns it into an editable template. Do not "fix" that by switching to `DD/MM/YYYY` — a test forbids it.

**Verification:** change-status suites 24/24; full suite 342 tests (339 pass, 3 pre-existing unrelated); type-check + lint pass; build pass.

### 2026-11-19: Effective Date no longer inserts today on focus

**Reported:** in Create Change Status, merely touching the empty Effective Date put today's date into the field, which looked like the date had been selected.

**Cause:** `DatePickerDMY` templates the current date into the input on focus (`prefillTodayOnFocus` defaults to `true`) so the user can edit day/month/year by segment. It never commits on blur (blur clears, `onChange` is not called), but the inserted text is indistinguishable from a chosen date.

**Fix:** the Change Status Effective Date field now passes `prefillTodayOnFocus={false}` (`ChangeStatusOrgFields.tsx`), so focus alone inserts nothing. Typing still works: `handleTextChange` auto-inserts the slashes once digits are typed, and clicking a segment selects it as soon as the text exists. The calendar icon still opens the native picker for an explicit choice.

Left untouched: the Leave date range, where `frontend/tests/leave-form-change-status-style.test.mjs` explicitly forbids `prefillTodayOnFocus={false}`, and the other date fields that keep segment-editing convenience.

**Note:** the field's placeholder is still the muted current date (`getCurrentDmyDatePlaceholder()`), a global convention pinned by `date-placeholder-format.test.mjs`; it is placeholder text, not a value.

**Verification:** new test in `change-status-rate-items.test.mjs` ("touching the Effective Date field does not insert the current date"); date-placeholder and leave-style suites 10/10; full suite 343 tests (340 pass, 3 pre-existing unrelated); type-check, lint and build pass.

### 2026-11-19: Effective Date click selects today (supersedes 133)

**Corrects entry 133.** The user clarified the intent: clicking the Change Status Effective Date should **select today** (so day/month/year can be clicked and edited instead of typing a full date). Entry 133 had disabled the prefill entirely, which removed that convenience.

**Implementation:** `DatePickerDMY` gained an opt-in prop `commitPrefillOnFocus` (default `false`). In `handleTextFocus`, when it is `true` the templated `DD/MM/YYYY` is also committed via `onChange(dmyToIso(editableDate))` and `usingCurrentDateTemplateRef` is cleared, so the value is real and blur does not wipe it. When the prop is absent the picker keeps the previous non-committing template behaviour (blur clears it, `onChange` never fires) — this matters because Leave date ranges must keep that behaviour and `leave-form-change-status-style.test.mjs` pins it.

`ChangeStatusOrgFields.tsx` now passes `commitPrefillOnFocus` (and no longer passes `prefillTodayOnFocus={false}`).

**Behaviour now:** one click → today's date is selected with the day segment highlighted; clicking a segment selects it; typing replaces; the calendar icon still opens the native picker. A stray click leaves today's date committed, which the user asked for.

**Tests:** `change-status-rate-items.test.mjs` updated to the new intent (asserts `commitPrefillOnFocus = false` default, the `if (commitPrefillOnFocus)` commit branch, and that the field opts in). Date-placeholder + leave-style + change-status suites 18/18; full suite 343 tests (340 pass, 3 pre-existing unrelated); type-check, lint and build pass.

### 2026-11-19: Verified employee-record vs movement-history data flow

**Requirement restated by the user (2026-11-19):** once an employee has a change status, the employee record shown on the Employees page must display the latest applied change status (the form's values replace the employee row), while the movement records and the joining date shown on the Change Status page must never change, because that page reads the movement history.

**Verified this already holds — no code change required:**

1. *Employee page shows the applied change status.* An applied movement writes its delta into `employees` (`movement-mutation.service.ts`), and the directory projects `current_change_status` from the latest movement filtered to `application_status: 'applied'`, `effective_date <= today`, excluding `Join`/`Change Contract` (`employee.service.ts:133-141`). A **pending/future** movement is deliberately not applied.
2. *Change Status page reads history only.* `ViewEmployeeChangeStatusDetail` / `EmployeesFilterFlyoutPanel`-independent rendering goes through `movementDisplayValues()`, which returns only `movement.new_values`; it never reads the employee row.
3. *Join record frozen.* `syncJoiningHistory()` returns early when any non-Join movement exists, so employee edits (and applied change statuses) cannot rewrite the Join snapshot or its `effective_date`.

**Live data evidence:** employee `168` has an applied `Allowance Adjustment (+)` (dept/position in `new_values` equal the employee row) and a pending `Change Contract` for 2026-11-21 (employee row still shows the current position). Its Join record remains `2026-08-03` with the original snapshot.

**Tests added** (`backend/modules/employee-relations/tests/relations.http.test.mjs`):
- "an applied change status replaces the employee record while every history row stays frozen" — asserts the employee row takes the applied values, the change-status record keeps the submitted `new_values`, and the Join row keeps its `effective_date`, `new_values` and `updated_at`.
- "a scheduled change status leaves the employee record and the Join record alone until it applies" — a 2999 effective date stays `pending`, the employee row and the Join record are unchanged.

**Verification:** relations 91/91; http 467 pass / 3 pre-existing failures (role-case `STAFF`/`Staff`, attendance device); backend type-check passes.

### 2026-11-19: Change statuses apply immediately, ignoring the effective date

**User decision (2026-11-19):** a change status must be applied to the employee record **on create**, ignoring the effective date. They reported that employee 168 (Khoeurn Chem) still showed `Software Developer Intern / PROBATION` while a `Change Contract` record for `Full Stack Developer / 3-YEAR FDC` sat as `pending` until 2026-11-21.

**Backend** `movement-mutation.service.ts`:
- `create()`: `const due = true;` (was `input.effective_date <= getCambodiaDateStr(now)`), so new records are stored `application_status: 'applied'` and the employee delta is written immediately.
- `update()`: same — `const due = true;` so an edited change status still drives the employee record.
- `applyScheduled(id, now, { force })`: new optional `force` skips the effective-date gate, so records created under the old rule can be applied through the same validated path (expectations, revisions, overlap checks, audit; failures still mark the row `blocked`).
- The effective date stays stored and displayed, but is no longer a gate. `assertNoLaterOverlap` still prevents contradictory later movements.

**One-off flush** (new `scripts/apply-pending-movements.mjs`, dry-run by default, `--apply` to write, run with `npx tsx`): listed and applied the single queued record. Result for employee 168: `pending → applied`; employee row now `Full Stack Developer / 3-YEAR FDC / end 2029-11-18 / salary 300`; the Join record is still `2026-08-03 / Software Developer Intern`.

**Tests:** `relations.http.test.mjs` test renamed to "a future-dated change status is applied at once, leaving the Join record untouched" and now asserts `application_status === 'applied'` plus the employee row taking the new department. relations 91/91; http 467 pass / 3 pre-existing failures; backend type-check and `tsc -p tsconfig.build.json` pass; server reloaded (health 200 direct and via the 3000 proxy).

**Note:** the directory's `current_change_status` still excludes `change_contract` movements, so after this flush employee 168's badge shows `Allowance Adjustment (+)` rather than `Change Contract`. The record values (position, contract) are correct.

### 2026-11-19: Change Status employee avatars enlarged to 40px

- At the user's screenshot-based request, enlarged employee avatars in the Change Status records table from 32px (`w-8 h-8`) to 40px (`w-10 h-10`) in `frontend/src/features/employees-hr/status-changes/components/MovementsTableRow.tsx`. Circular cropping, the border, fallback avatar, employee name alignment, and `object-cover` behavior remain unchanged.
- Updated the existing sizing assertion in `frontend/tests/change-status-table-selection.test.mjs`; unrelated pre-existing row-menu edits in that test file were preserved.
- Verification passed: frontend `npm run type-check`; focused ESLint on `MovementsTableRow.tsx` with `--max-warnings 0`; frontend production `npm run build` (3,020 modules; existing PostCSS `from` and large-chunk warnings); targeted `git diff --check`.
- Focused `change-status-table-selection.test.mjs` result: 3/5 tests passed. The two failures are unrelated stale assertions against the concurrently changed `MovementsTableRowMenu.tsx`: expected `data-[state=open]:bg-[#2990ea]` and `h-8 w-8 rounded-[3px]`, while current source uses shared `size="icon-sm"` and accent styling. The avatar assertion itself passed before the second unrelated assertion failed; these unrelated findings were not changed.
- Installed-Chrome Playwright exercised the real `/change-statuses` route on the existing Vite server with fictional mocked API data. The circular avatar frame measured exactly 40x40px at 1440x900 and 390x844 (38x38px image content inside the 1px border); `object-fit: cover` remained active, mobile document overflow was false, and zero page errors occurred. Final screenshot inspected. Temporary QA scripts/screenshots were removed; no real HR records were read or written.

### 2026-11-19: Every change status type shows in the employee directory badge

**Reported:** the Employee directory "Employment status" column showed only `Allowance Adjustment (+)` for employee 168, never the newer `Change Contract` record — i.e. not all change status types were displayed.

**Cause — the exclusion was in three places:**
1. `backend/modules/employees/services/employee.service.ts` directory include filtered `title: { notIn: ['Join', 'Change Contract'] }` **and** `movement_type: { not: 'change_contract' }`, plus `effective_date <= today`.
2. `backend/modules/employees/mappers/employee-projection.ts` `projectDirectoryEmployee()` nulled the badge when the title was `Join` or `Change Contract`.
3. `frontend/src/features/employees-hr/employees/components/EmployeesTableRow.tsx` and `EmployeesGridView.tsx` both rendered the badge only when `current_change_status.toLowerCase() !== "change contract"`.

**Fix:** all three now exclude **only the Join record**. Every change status type — contract changes included — becomes the current change status. The `effective_date <= today` gate was also removed from the directory query, matching the new apply-on-create rule (entry 136). The now-unused `getCambodiaDateStr` import was dropped from `employee.service.ts`.

**Live effect:** employee 168's badge is now `Change Contract` (verified with the same lateral query the directory uses).

**Tests:** `employee-projection.test.ts` updated — `Change Contract` now yields that title, `Join` (including `' join '`) still yields null. `change-status-table-selection.test.mjs` assertions updated because the row trigger moved to the shared `Button` (`variant="ghost"`, `size="icon-sm"`, `data-[state=open]:bg-accent`, `ri-settings-3-line`) — those two failures pre-dated this change.

**Verification:** relations 91/91; employees suite 68 pass / 2 pre-existing failures (role-case `STAFF` vs `Staff`); frontend 343 tests (340 pass, 3 pre-existing); frontend type-check, lint and build pass; backend type-check and build pass; server reloaded.

### 2026-11-19: Employee directory shows every change status as a badge

**Supersedes the single-badge behaviour of entry 138.** The user wants the Employee directory "Employment status" column to list **every** change status the employee has, not only the most recent one.

**Backend:**
- `backend/modules/employees/services/employee.service.ts` — the directory include now takes up to 8 applied movements (`take: 8`, still excluding `Join`, still ordered newest-first).
- `backend/modules/employees/mappers/employee-projection.ts` — `projectDirectoryEmployee()` now returns `change_statuses: string[]` (trimmed, Join excluded, de-duplicated, newest first) and keeps `current_change_status` = `change_statuses[0]` for any single-value consumer.
- Verified through the live API with a locally minted token: employee `168` returns `["Change Contract","Allowance Adjustment (+)"]`.

**Frontend:**
- `frontend/src/features/employees-hr/employees/types.ts` — added `change_statuses?: string[] | null`.
- `EmployeesTableRow.tsx` and `EmployeesGridView.tsx` render one badge per entry of `change_statuses ?? (current_change_status ? [current_change_status] : [])`, keyed by title.

**Tests:** `employee-projection.test.ts` renamed to "directory exposes every change status title…" — asserts the deduped newest-first array, `current_change_status` = first, empty array when none, and that `Join` / `' join '` never appear.

**Live data note:** only 2 non-Join movements exist in the database (both employee 168, both `applied`), so only that employee can show badges. Every other employee genuinely has no change status.

**Verification:** employees suite 68 pass / 2 pre-existing role-case failures; frontend 343 tests (340 pass, 3 pre-existing); frontend type-check, lint, build pass; backend type-check and `tsc -p tsconfig.build.json` pass; server reloaded (health 200 on 4000 and via the 3000 proxy).

### 2026-11-19: Employee directory keeps a single change status badge

**Supersedes entry 139.** The user did NOT want a stack of change-status badges; they want exactly **one** badge in the Employee directory "Employment status" column. Reverted the multi-badge work.

**Backend:**
- `employee.service.ts` directory include back to `take: 1` (latest applied movement, `Join` excluded).
- `employee-projection.ts` `projectDirectoryEmployee()` returns only `current_change_status` (first non-Join title, or null). The `change_statuses` array is gone.

**Frontend:**
- `types.ts`: removed `change_statuses`.
- `EmployeesTableRow.tsx` and `EmployeesGridView.tsx` back to a single badge rendered from `current_change_status`.

**Behaviour now:** the column shows ONE change-status badge (the newest applied record of any type, contract changes included) followed by the existing `Employed` and `Active` status badges. Verified through the live API: employee 168 → `current_change_status="Change Contract"`, and the payload no longer carries `change_statuses`.

**Tests:** `employee-projection.test.ts` back to the single-value contract, plus an assertion that the newest of several movements wins and that `change_statuses` is absent.

**Verification:** employees suite 68 pass / 2 pre-existing role-case failures; frontend 343 tests (340 pass, 3 pre-existing); frontend type-check, lint, build pass; backend type-check and build pass; server reloaded (health 200 direct and via proxy).

### 2026-11-19: Employee directory hides the change-status pill entirely

**Final decision (user, 2026-11-19):** hide the change-status pill **entirely** in the Employee directory. Supersedes entries 138, 139 and 140.

**Backend:**
- `employee.service.ts` `listDirectory()` no longer includes `employee_movements` at all — the directory query returns only `branches` and `work_locations` relations.
- `employee-projection.ts` `projectDirectoryEmployee()` simply strips any `employee_movements` it is given and returns the plain projected employee. It no longer emits `current_change_status` (and `change_statuses` was already removed).

**Frontend:**
- `EmployeesTableRow.tsx` and `EmployeesGridView.tsx`: the change-status badge markup is gone; the Employment status cell shows only the job-status and account-status pills (`Employed`, `Active`, …).
- `types.ts`: removed `current_change_status` (no other consumer existed — checked across `frontend/src`).

**Verified via the live API:** `/employees/directory?search=chem` returns employee 168 with **no** `current_change_status` key, while the record values from the applied change status remain correct (`position = "Full Stack Developer"`, `contract_type = "3-YEAR FDC"`).

**Tests:** `employee-projection.test.ts` rewritten as "directory rows never expose movement data or a change status" — asserts the projected payload equals the plain employee and that neither `current_change_status` nor `change_statuses` appears for empty, Join-only or multi-movement input.

**Verification:** employees suite 68 pass / 2 pre-existing role-case failures; frontend 343 tests (340 pass, 3 pre-existing); frontend type-check, lint, build pass; backend type-check and build pass; server reloaded (health 200 direct and via the 3000 proxy).

### 2026-11-19: Joining Info follows the latest applied change status

**Corrects entry 135/141-era behaviour for the Joining Info tab.** The user's screenshots show Employee Movements containing an applied `Change Contract` (Full Stack Developer, 3-YEAR FDC) while Joining Info still displayed the join-era values (Software Developer Intern, PROBATION). Requirement: **Joining Info must follow the latest applied change status from Employee Movements**, while the Join record on the Change Status page must remain untouched when joining info is edited.

**Frontend** `frontend/src/features/employees-hr/employees/components/profile/JoiningInfoTab.tsx`:
- The snapshot loader no longer always picks the Join record. It filters `application_status === "applied"` non-Join movements, sorts by `effective_date` desc then `created_at` desc, and uses `applied[0]` as the display source, falling back to the Join record when the employee has no applied change status.
- `JoiningMainInfoSection` already prefers the supplied snapshot over the employee row, so its field-by-field resolution needed no change.

**Unaffected (verified):**
- The Change Status page still renders each movement from its own `new_values` (`movementDisplayValues`), so the Join row keeps 03/08/2026 and the join-era values.
- `syncJoiningHistory()` in `employee-mutation.service.ts` still returns early when any non-Join movement exists, so editing joining info cannot rewrite the Join record once a change status exists.

**Live data check (employee 168):** latest applied movement `Change Contract` (effective 2026-11-21) carries position `Full Stack Developer`, contract `3-YEAR FDC`, effective `2026-11-19`, end `2029-11-18`, type `FULL-TIME`, rate `300`, level `Junior` — these are what Joining Info will now display.

**Tests:** `employee-authoritative-detail.test.mjs` test renamed to "Joining Info follows the latest applied change status, falling back to the Join record" and now pins the applied-filter, the `applied[0] ?? records.find(isJoin)` source selection, and the `isJoin` helper. 12/12 pass. Full suite 343 (340 pass, 3 pre-existing); type-check, lint and build pass.

**Note:** the Joining Info tab's heading and fields still say "Joining Info"/"Joining Date", but the values now describe the latest change status — the joining date itself still comes from the employee row and never changes.

### 2026-11-19: Replaced square blue action button in MovementsTableRowMenu with plain icon-only button

### 2026-11-19: Leave type summary restyled as a headed stats card

**Request:** apply the card style shown in the screenshot (headed "Annual Leave Summary" with three stat tiles) to the leave-type balance summary in the leave request form.

**Change** `frontend/src/features/leave-holidays/leave/components/form/LeaveFormTypeBalances.tsx` — rewritten from a compact inline block (value + label stacked, icon on the right, `bg-slate-50/70`, `max-w-md`) into a card matching the reference:
- `<section>` with `rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5`
- header row: `ri-calendar-event-line` in `text-[#0284c7]` + `text-sm font-semibold` heading, separated by `border-b border-border pb-3`
- body grid `sm:grid-cols-3` of tiles; each tile is a `size-9 rounded-full` icon badge (blue calendar / amber clock / emerald check, each with its dark-mode variant) followed by a `text-xl font-semibold` value and a `text-xs text-muted-foreground` label underneath.
- New optional `leaveTypeLabel` prop; the heading renders `tx("{{value0}} Summary", { value0 })`, so Annual Leave reads "Annual Leave Summary". Falls back to the existing "Leave Summary" key when no label is available. Values still go through the same `formatValue` guard (No limit/Unlimited → 0).

**Call site** `LeaveFormDatesSection.tsx` now passes `leaveTypeLabel={activeTypeCfg?.label || getLeaveTypeDisplay(formData.leave_type).fullName}`; the render condition (`selectedEmployee && formData.leave_type`) is unchanged.

**i18n:** added `ui.{{value0}} Summary` to both `en` and `km` catalogues ("{{value0}} Summary" / "សង្ខេប {{value0}}"). All three stat labels already existed.

**Tests:** `leave-form-change-status-style.test.mjs` assertion loosened to the multi-line JSX form (`\{selectedEmployee && formData\.leave_type && \(\s*<LeaveFormTypeBalances`); 7/7 pass, plus localization 13/13. Full suite 344 tests (341 pass, 3 pre-existing unrelated); type-check, lint and build pass; `check:i18n` stays at 66 findings (the pre-existing `LEAVE TYPE INFO` attribute finding included).

### 2026-11-19: Employee XLSX dates use numeric DD/MM/YYYY formatting

- At the user's request, updated employee Excel exports so every full date displays in numeric `DD/MM/YYYY` form, for example `19/11/2026`, without changing the 108-column layout.
- `frontend/src/features/employees-hr/employees/exports/exportEmployeeFormXlsx.ts`: added calendar-date validation/formatting around the existing UTC Excel-serial conversion. Single valid dates remain true numeric Excel cells (`t="n"`). Dates inside grouped multi-record family, education, training, employment, and movement-contract cells are converted from ISO to `DD/MM/YYYY` text because one spreadsheet cell cannot contain several numeric dates. Invalid dates remain unchanged rather than overflowing into another date.
- `frontend/src/features/employees-hr/employees/exports/employeeFormXlsxStyles.ts`: replaced locale-dependent built-in date format ID 14 on body/wrapped-date styles with explicit custom number format ID 164, `formatCode="dd/mm/yyyy"`, and registered the custom `<numFmts>` definition. Header/body fills, fonts, borders, alignment, widths, merges, and other number formats remain unchanged.
- `frontend/tests/employee-form-xlsx.test.mjs`: added coverage across every entry in `EMPLOYEE_XLSX_DATE_COLUMNS`, including DOB, identification expiration, family DOB, education/training/employment dates, NSSF/joining dates, and contract start/end dates. It checks numeric cell types, custom styles, grouped DMY text, and the exact Excel serial 46345 for 19/11/2026.
- Verification passed: employee XLSX suite 15/15; employee full-form import suite 14/14 (round-trip compatibility); frontend `npm run type-check`; focused ESLint on both changed source files with `--max-warnings 0`; targeted `git diff --check`; frontend production `npm run build` (3,020 modules; existing PostCSS `from` and large-chunk warnings).
- Verification used fictional in-memory records and actual XLSX ZIP/XML generation; no real HR data was read or written. Native Microsoft Excel visual rendering was not performed.

### 2026-11-19: Leave balances moved under the selected employee

**Request:** the leave-balance summary should render at the bottom of the **selected employee** card (EMPLOYEE INFO section), not under the Leave Type field.

**Moved** (`frontend/src/features/leave-holidays/leave/components/form/`):
- `LeaveFormEmployeeSection.tsx` now takes optional `currentStats` and `leaveTypeLabel` props and renders `<LeaveFormTypeBalances>` directly beneath `LeaveEmployeeDetailsCard` inside the `selectedEmployee` block (container changed to `mt-4 space-y-4`). Condition: `currentStats && leaveTypeLabel`.
- `LeaveFormDatesSection.tsx` no longer renders the card, no longer accepts `currentStats`, and the now-unused `LeaveFormTypeBalances` import and `LeaveTypeBalanceStats` type import were removed.
- Both callers (`CreateLeaveForm.tsx`, `DirectCreateLeaveForm.tsx`) pass `currentStats` and `leaveTypeLabel` to the employee section instead of the dates section; `leaveTypeLabel` = `activeTypeCfg?.label || getLeaveTypeDisplay(formData.leave_type).fullName`, and both now import `getLeaveTypeDisplay`.

**Tests:** `leave-form-change-status-style.test.mjs` assertion now checks `employeeSection` matches `{currentStats && leaveTypeLabel && (<LeaveFormTypeBalances` and that `datesSection` no longer references `LeaveFormTypeBalances`. 7/7 pass. Full suite 344 tests (341 pass, 3 pre-existing unrelated); type-check, lint and build pass; `check:i18n` unchanged at 66.

**Note:** the card still only appears once a leave type is chosen (the balances depend on it). On the mobile 2-step flow the employee step now shows the summary, and the leave-type step no longer does.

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

### 2026-11-17: division and department heads in employee Joining Info

- Updated `frontend/src/features/employees-hr/employees/components/add-employee/org/OrgLeadershipFields.tsx` to label the selector `Head of Div. / Depart.` and update its placeholder and approval-condition text. `OrgJoiningInfoSection.tsx` uses the full `Division` label and its leadership comment was aligned.
- Confirmed in `backend/prisma/schema.prisma` and organization routes that divisions already provide `head_of_division_id` and `head_of_division_name`; no migration was needed. The selector fetches `/reference/divisions`, filters disabled records, merges division heads with department heads, deduplicates names, and labels each option by its organizational role. Existing `head_of_department` and `head_of_department_id` form mappings remain unchanged, including preservation of a current value not present in fetched options.
- Added `frontend/tests/employee-division-leadership.test.mjs`; all 3 checks pass. Frontend type-check and focused ESLint pass. Final production build passed with 3,005 modules and existing nonblocking PostCSS/large-chunk warnings.
- An installed-Edge browser check opened Add Employee → Joining Info with mocked organization records and confirmed both `Dara Division · Head of Division Technology` and `Sokha Department · Head of Department Engineering` appear; selecting Dara Division succeeded. Temporary preview files were removed.
- Follow-up diagnosis for a missing live `TESTING` division head found that `useDivisions` uses `{ cache: 'no-store' }` while the employee selector used the default request. `/reference/divisions` sends public 12-hour cache headers, so the employee form could use stale data. Changed the selector to the same `{ cache: 'no-store' }` request and updated the regression assertion. Aggregate-only database checks confirmed one active non-deleted division has a head name; no employee names were read. Three tests, type-check, focused ESLint, and the 3,005-module production build pass after this cache fix.

### 2026-11-17: employee contract date and leadership field order

- In the shared `OrgContractInfoSection.tsx`, kept `Effective Date` directly below `Contract Type` and renamed `Contract End Date` to `End Date`, preserving `contract_effective_date`, `contract_end_date`, `fdc_end_date`, validation, and automatic end-date calculations for both add and edit forms.
- Confirmed `Head of Div. / Depart.` remains directly after `Supervisor Name` in `OrgLeadershipFields.tsx`; no duplicate leadership field was added.
- Added `frontend/tests/employee-contract-layout.test.mjs` for the contract ordering, date bindings, and leadership ordering. Five checks across this suite and `employee-division-leadership.test.mjs` pass. Frontend type-check, focused ESLint, and the 3,005-module production build pass.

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
- Added `exports/employeeFormXlsxData.ts`: maps current employee/form values into the exact template columns, including all eight repeating record groups, NSSF fields, joining/contract/payroll values and the nine named rate amounts. Nested records generate continuation rows with blank employee identity cells; scalar salaries appear only once, avoiding duplicate employees and totals. NSSF joining date follows current Joining Info; zero/false values are preserved. Directory salary masking also covers history wages, NSSF compensation, contract rates, tax salary and allowances.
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

### 2026-11-17: strict one-row-per-employee XLSX export

- User explicitly selected Option 1: fixed columns and exactly one worksheet row per employee. Multiple bank accounts, identifications, emergency contacts, family members, education, training, employment and achievement records must remain inside their existing section cells; no continuation rows or dynamic numbered columns.
- Added `frontend/src/features/employees-hr/employees/exports/employeeFormXlsxRecords.ts`. Repeated values are numbered on separate lines inside each cell (`1. …\n2. …\n3. …`). Missing values use a numbered em-dash placeholder when needed to keep fields aligned. Import recognizes and removes only the generated numbering, preserving natural values such as institute names that contain commas.
- `frontend/src/features/employees-hr/employees/exports/employeeFormXlsxData.ts` now always returns one 108-column row per employee and groups every repeatable section into its existing cells. `employeeFormXlsxStyles.ts` adds a centered wrapped body style used only for multiline grouped cells, while `exportEmployeeFormXlsx.ts` increases each employee row height according to its largest record count. Other cells retain the centered single-line style; template headers, fonts, colors and columns stay unchanged.
- `frontend/src/features/employees-hr/employees/components/import/fullFormRecords.ts` splits grouped cells back into individual nested records. `fullFormImport.ts` retains the first bank/ID/emergency value for root compatibility and still accepts legacy continuation-row workbooks.
- Updated regression assertions in `frontend/tests/employee-form-xlsx.test.mjs` and `frontend/tests/employee-full-form-import.test.mjs` for four education records, three emergency contacts, aligned missing fields, multiple family/history records and complete one-row export/import round trips; synchronized full-form expectations with the current 108-column format (107 for the legacy no-Title form).
- Verification: 57/57 combined employee XLSX/import/export tests passed; focused ESLint, frontend type-check and production Vite build passed. Build retained the existing PostCSS `from` option and large-chunk warnings. No employee records or user workbooks were changed.

### 2026-11-17: comprehensive full-project feature matrix synchronized into project memory

- Performed a complete, end-to-end audit of all 17 functional business domains, all 17 frontend feature packages under `frontend/src/features/`, drawer navigation groups (`constants.ts`), router paths (`router/config.tsx`), all 17 backend API module controllers and routes (`backend/routes/index.ts`), and all 80+ Prisma models (`schema.prisma`).
- Synthesized and structured a permanent Comprehensive Feature & Domain Matrix inside project memory covering:
  1. Authentication, Accounts & Granular Permissions (`/auth`, WebAuthn, OAuth, passkeys, MFA)
  2. Organization & Company Structure (`/organization`, branches, work locations, departments, divisions, org chart, unity apps)
  3. Employee Records & Self-Service Profiles (`/employees`, `/self-service`, 108-col exports/imports, profile view, settings)
  4. Employee Relations, Performance, Warnings & Complaints (`/hr`, movements, disciplinary, warnings, PIP, feedback)
  5. Onboarding & Offboarding Lifecycle (`/onboarding`, `/offboarding`, checklists, asset return clearance)
  6. Recruitment & Hiring Pipeline (`/recruitment`, jobs, candidates, interviews, offer letters, employment contracts)
  7. Time & Attendance, Scheduling & Biometric Terminals (`/attendance`, `/terminal`, `/iclock` ZKTeco ADMS, shifts, templates, GPS)
  8. Leave Management & Public Holidays (`/leaves`, `/holidays`, fractional day rules, sequential multi-stage approvals)
  9. Missions & Working Outside (`/missions`, `/working-outside`, off-site work check-in/out with photos & GPS)
  10. Payroll, Finance, Benefits & Work Logs (`/payroll`, `/finance`, `/benefits`, `/work-logs`, approval workflows)
  11. Meeting Rooms & Training Logistics (`/meeting-rooms`, `/training`, room bookings with conflict prevention)
  12. IT Asset Management & Support Tickets (`/it/assets`, `/it/tickets`, `/tools`, inventory and employee tagging)
  13. Documents & Object Storage (`/storage`, `/documents`, `/document-folders`, S3 pre-signed upload/download)
  14. Company Announcements & Notifications (`/announcements`, `/notifications`, Telegram bot queue, FCM push)
  15. Dashboards, Analytics & Reporting (`/dashboard`, `/analytics`, `/reports`, consolidated cross-domain reports)
  16. Master Reference Data & Caching (`/reference`, in-memory and Redis caches with automatic invalidation)
  17. System Administration, Audit Trail & Recycle Bin (`/admin`, `/audit-log`, `/recycle-bin`, `/settings`, health probes)
- Integrated the newly installed `schema-analyzer` skill into the installed skills catalog.
- Preserved all historical work log entries, SonarQube connected-mode notes, and user preferences.
- Cleaned up and properly organized the `Outstanding Issues and Blockers` section.

### 2026-11-17: current-date placeholders restored

- Replaced instructional or zero-filled date placeholders with values generated from the browser's current local date. Shared DMY inputs show the current `DD/MM/YYYY`; ISO-style fields show the current `YYYY-MM-DD`; year-only fields show the current year.
- Added `frontend/src/components/common/datePlaceholders.ts` with reusable local-date formatters and connected `DatePickerDMY` plus employee contract-end placeholders to it. Date display parsing and ISO storage behavior remain unchanged.
- Empty shared DMY fields now promote the displayed current date to an editable template on focus. Clicking selects the day, month, or year segment so typing replaces that segment while retaining the rest of the date. Only a complete valid 10-character DMY edit is committed; leaving the generated template untouched clears it back to the placeholder and does not save a date.
- Updated mission date ranges, movement filters, working-outside dates, employee add/profile dates, asset purchase date, candidate on-board date, and employee achievement year. `frontend/tests/date-placeholder-format.test.mjs` prevents text or fixed zero placeholders from returning.
- Verification passed: runtime formatter check returned `17/11/2026`, `2026-11-17`, and `2026` for the supplied 2026-11-17 date; focused test 3/3, focused ESLint, frontend type-check, production Vite build, and targeted `git diff --check` passed. The build retained the existing PostCSS `from` option and large-chunk warnings.

### 2026-11-17: editable schedule-template day totals

- Added optional `day_off_weekend` and `working_days` values to the schedule-template JSON model. They persist through the existing system-setting/local-storage workflow, require no database migration, and remain compatible with legacy templates.
- `TemplateInfoCard.tsx` now exposes editable numeric Day Off/Weekend and Working Days fields supporting whole and half-day values. New and legacy templates follow the calculated seven-day schedule until a user edits either total; a reset control restores the weekly calculation.
- Added `scheduleTemplateTotals.ts` to calculate legacy defaults and prefer valid saved custom totals. `ScheduleTemplateTableRow.tsx` now displays saved totals, with calculated fallback values for older records. English and Khmer catalogue strings were added for the new controls and validation message.
- Added `frontend/tests/schedule-template-editable-totals.test.mjs`; focused tests passed 3/3. Runtime verification produced calculated `2 / 5` and custom `4 / 26`; focused ESLint, frontend type-check, production Vite build, and targeted `git diff --check` passed. The build retained the existing PostCSS and chunk-size warnings. `npm run check:i18n` still fails on unrelated pre-existing missing catalogue entries elsewhere; none of the new schedule-template strings were reported.

### 2026-11-17: Change Status rate label renamed

- At the user's request, changed `Rate After Contract` to `Rate After Probation` only in the shared Change Status form component `frontend/src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx`; the separate Add Employee contract label remains unchanged.
- Added matching English and Khmer catalogue entries in `frontend/src/i18n/local/en/ui.ts` and `frontend/src/i18n/local/km/ui.ts`, and updated `frontend/tests/change-status-contract-info.test.mjs`.
- Verification passed: 4/4 focused tests, focused ESLint, frontend type-check, production Vite build (3,007 modules), and targeted `git diff --check`. Existing PostCSS `from` and large-chunk warnings remain. `npm run check:i18n` still reports unrelated pre-existing missing catalogue entries and untranslated text elsewhere; the new Rate After Probation label was not reported.

### 2026-11-18: Change Status rate items use setup data; global button focus ring refined

- Added `RATE ITEM INFO` immediately after `CONTRACT INFO` in both create and edit Change Status forms by reusing `CompRateItemsSection.tsx`. The table supports editable amounts and remarks and submits them through movement history and employee profile updates (`changeStatusSubmit.ts`, `movementPayloadBuilder.ts`, and `editMovementService.ts`). Other movement workflows that do not supply rate items preserve existing values.
- Replaced the initial hardcoded Change Status defaults after the user reported that setup data was not displayed. `useChangeStatusFields.ts` now uses `useEmployeeRateItems(isOpen)` and `mergeRateItemSettings(...)`: only active `/employees/rate-items` records are shown, ordered by `display_order`, with employee/movement amounts and remarks merged by normalized item name. Setup defaults are used when no saved override exists. Closed modals do not fetch; loading and no-active-item rows were added with English/Khmer text.
- Changed the shared `frontend/src/shared/components/ui/button.tsx` keyboard focus ring from a 2px offset to zero offset, removing the doubled halo while retaining a visible 2px ring. This global style covers Employees and Change Status shared buttons.
- Added `frontend/tests/change-status-rate-items.test.mjs` and extended `frontend/tests/employee-header-actions.test.mjs`. Verification passed: 12/12 combined focused tests, frontend type-check, focused ESLint for all affected source files, targeted `git diff --check`, and production Vite build (3,007 modules; existing PostCSS `from` and large-chunk warnings remain).
- Installed-Chrome Playwright checks passed for the Employee three-dot dropdown and the Change Status header/modal. They verified mouse click without a focus halo, keyboard focus without an offset ring, dynamic setup-only rows, inactive-item exclusion, saved employee overrides, and editable amount/remark values using mocked APIs. No real movement or employee save was performed. Temporary QA files and screenshots were removed.

### 2026-11-18: Employee filter/button pattern shared with Change Status

- Added shared `filterSelectClassName` to `frontend/src/shared/components/ui/filter-toolbar.tsx` for the Employee-style 36px rounded filter select, including a visible flush keyboard focus ring. Both `EmployeesFilterBar.tsx` and `MovementsFilterBar.tsx` now use it instead of duplicated class strings.
- Converted Employee and Change Status export triggers to the shared `Button` with small outline/secondary variants and accessible expanded/menu state. Existing export callbacks and menu content remain unchanged.
- At the user's clarification, redesigned `MovementsHeader.tsx` to match Employees: the primary **Change Status** button now directly calls `onOpenRecordModal`; a separate shared three-dot `DropdownMenu` contains only the routed **Change Status Setting** link. Removed the custom dropdown state/listeners and the create action from that menu. Added English/Khmer text for `More Change Status actions`.
- Updated `frontend/tests/global-filter-toolbar.test.mjs` and `frontend/tests/movements-header.test.mjs`. Verification passed: 9/9 focused global-filter/header tests, frontend type-check, focused ESLint, targeted `git diff --check`, and production Vite build (3,007 modules; existing PostCSS/chunk warnings remain).
- Installed-Chrome Playwright checks with mocked APIs confirmed identical Employee/Change Status select styling, working export menus, direct Change Status create opening, and a separate settings-only three-dot menu. No exports or record writes were performed. Temporary QA artifacts were removed.

### 2026-11-18: global header/filter pattern extended to Exit, Warning, and Complaint

- `ExitHeader.tsx` now matches Employees/Change Status: direct primary **Exits** create action, separate permission-gated three-dot **Exit Setting** menu, bold page title, and shared Button/DropdownMenu components. `ExitFilterBar.tsx` uses shared `filterSelectClassName` for both selects and the shared export Button open state. Added `More Exit actions` translations.
- `DisciplinaryHeader.tsx` now directly opens create from **Warnings** and places **Warning Setting** in a separate permission-gated three-dot menu. `warnings/page.tsx` uses `useWarningPermission` and passes the setting permission in normal and partner-blocked states.
- `WarningFilterBar.tsx` and `ComplaintFilterBar.tsx` now use the global `FilterToolbar`, shared select styles, shared buttons, and clear-filter actions. Removed the duplicate Warning toolbar settings control and the dead Complaint Filter Settings button. Complaint export retains its XLSX callback with outside-click closing and accessible shared trigger.
- `ComplaintHeader.tsx` directly opens create without an empty three-dot menu because Complaints has no settings route. `DisciplinaryDateFilter.tsx` and `ComplaintDateFilter.tsx` now use shared small outline/default Buttons instead of custom rounded pill triggers. Added `More Warning actions` translations.
- Added `frontend/tests/exit-global-controls.test.mjs` and `frontend/tests/warning-complaint-global-controls.test.mjs`. Verification passed: 16/16 combined focused tests across Exit/Warning/Complaint/Employee/Change Status global controls, frontend type-check, focused ESLint, targeted diff checks, and production Vite build (3,007 modules; existing PostCSS/chunk warnings remain).
- Installed-Chrome Playwright checks with mocked APIs passed for direct create actions, settings links/menus, shared 36px selects, and Complaint/Exit export menus. No real records or exports were written. Temporary QA artifacts were removed.

### 2026-11-18: shared three-dot dropdown opening glitch removed

- The user reported the same visual glitch when opening three-dot menus on all pages. All affected headers use `frontend/src/shared/components/ui/dropdown-menu.tsx`; its content was marked `data-motion="popover"`, causing the global GSAP `SystemMotion` observer to animate every menu from 98% scale with a fade.
- Changed shared `DropdownMenuContent` to `data-motion="none"`, disabling that entrance scaling for every consumer while preserving Radix positioning, keyboard/focus behavior, menu content, and existing close lifecycle. This covers Employees, Change Status, Exit, Warning, employee row actions, and announcement row actions.
- Extended `frontend/tests/employee-header-actions.test.mjs` with a shared-dropdown motion regression check. Verification passed: 14/14 focused tests, focused ESLint, frontend type-check, targeted diff check, and production Vite build (3,007 modules; existing PostCSS/chunk warnings remain).
- Installed-Chrome Playwright exercised Employees, Change Status, Exit, and Warning menus with mocked APIs. Every menu had `transform: none`, `opacity: 1`, and an unchanged bounding box between immediate opening and 300ms afterward. No browser page errors occurred. Temporary QA artifacts were removed.

### 2026-11-18: movement card shows organization head below supervisor

- `frontend/src/features/employees-hr/employees/components/overview/movements/EmployeeMovementCard.tsx` now displays the saved `head_of_department` movement value (falling back to the employee value) directly below Supervisor. The label reads `Head of Department` when a distinct department exists, or `Head of Division` for division-only assignments; the latter handles legacy join records that copy the division into the department display field.
- Focused ESLint, `git diff --check`, and `npm run type-check --workspace=frontend` passed.

### 2026-11-18: latest Change Status appears in Employee directory

- At the user's choice, the Employee list shows each employee's latest effective Change Status title while retaining the existing employment and lifecycle labels. `backend/modules/employees/services/employee.service.ts` selects the latest nondeleted, non-Join movement effective by the current date for each directory employee; `backend/modules/employees/mappers/employee-projection.ts` exposes only `current_change_status` and strips the movement relation before projection. The directory controller uses this mapper.
- `frontend/src/features/employees-hr/employees/types.ts`, `components/EmployeesTableRow.tsx`, and `components/EmployeesGridView.tsx` display the title in table and grid views. Existing Change Status save callbacks already reload the directory or reload it on navigation, so the new value is fetched after updates.
- Added a projection regression check in `backend/modules/employees/tests/employee-projection.test.ts` for the title and movement-record privacy. Compiled that focused test to a checked workspace temporary directory and ran it with Node: 5/5 passed; temporary output was removed. Frontend and backend TypeScript checks, focused frontend ESLint, and targeted `git diff --check` passed. Direct TS test execution hit sandbox `spawn EPERM`, so the compiled Node run was used. No live database or browser verification was performed.

### 2026-11-18: edited Change Status records display the new status

- `frontend/src/features/employees-hr/employees/components/overview/movements/editMovementService.ts` now recalculates `movement_type` when an edited record's title changes, using configured Change Status types and the built-in type mapping before keyword fallback. An unchanged title retains its existing movement type.
- `frontend/src/features/employees-hr/status-changes/components/MovementsTableRow.tsx` now shows the saved title in the Status column instead of always displaying the generic movement-type label. The existing edit success callback reloads movement data; the Employee directory's `current_change_status` projection then reads the updated latest title.
- Frontend type-check, focused ESLint, targeted `git diff --check`, and `change-status-table-selection.test.mjs` (3/3) passed. Direct Node execution of `change-status-leadership.test.mjs` had 2/3 passing; its failing assertion checks ordering in `CreateChangeStatusModal.tsx`, which already had unrelated worktree changes. The `node --test` runner itself hit sandbox `spawn EPERM`.

### 2026-11-18: Change Status edit sync and slow list refresh

- The edit flow in `frontend/src/features/employees-hr/employees/components/overview/movements/editMovementService.ts` sent `company` in the employee update whenever a BU was selected. The employee model/update API does not accept that field, so the movement could save while the employee update failed silently. Removed `company`, retained valid `bu_full_name`, and now surfaces any employee update failure instead of showing a false success toast.
- `frontend/src/features/employees-hr/status-changes/hooks/useMovementsData.ts` now loads reference lookups independently from the movement/employee list and keeps existing rows visible during refresh. The loading skeleton is used for the initial load only; edit success still refetches movements and directory employees.
- Frontend type-check, focused ESLint, targeted `git diff --check`, and `change-status-rate-items.test.mjs` (5/5) passed. Live API/browser behavior was not verified.

### 2026-11-18: Employee Directory helper text removed

- Removed the `1 matching employees` result/loading paragraph from `frontend/src/features/employees-hr/employees/page.tsx`; filtering, employee rows, empty state, and pagination totals remain unchanged.
- At the user's follow-up request, removed the `Your people, organized...` subtitle from `frontend/src/features/employees-hr/employees/components/EmployeesHeader.tsx`; the title and actions remain unchanged.
- Extended `frontend/tests/employee-header-actions.test.mjs` for both removals. Final verification passed: 6/6 focused tests, frontend type-check, focused ESLint, targeted diff check, and production Vite build (3,008 modules; existing PostCSS/chunk warnings remain). A mocked-API Chrome check verified the matching count was absent while the employee row and pagination total remained.

### 2026-11-18: Change Status full-page form, selected-employee summary, and larger Poppins controls

- Added `change-status/ChangeStatusEmployeeSummary.tsx`, displayed after selection in `CreateChangeStatusModal.tsx`. It uses the selected record to show avatar, active status as Employed, employee code, position, division, department, business unit, supervisor, head of department, site, formatted joining date, and employee type with responsive columns.
- Converted Create Change Status from a centered modal into an Add Employee-style full-page form: sidebar-aware left offset, fixed header with a bold Create Change Status title, `max-w-7xl` content, internal scrolling, and shared ScrollToTopButton. Existing field state, rate items, validation, and submission code remain unchanged. The bold-title change passed its focused regression test, ESLint, and production build.
- Applied the primary Poppins `font-display` stack and scoped `frontend/src/styles/change-status-form.css`, imported by `index.css`. The current source uses 16px control text, 28px desktop/36px coarse-pointer minimum control heights, 14px labels and section headings, and a 64px textarea minimum. It also contains compact rate-table padding and a scoped 14px rate-item cell text rule added at the user's request. Checkbox/radio/screen-reader-only inputs are excluded, and other modules are unaffected.
- Added `frontend/tests/change-status-employee-summary.test.mjs` and `frontend/tests/change-status-typography.test.mjs`; updated `change-status-modal.test.mjs`. Earlier layout/sizing stages passed type-check, ESLint, browser checks, and production builds. The latest summary text change passed 3/3 focused tests, ESLint, and diff checks; production builds for the latest summary/rate-item refinements were not run because the user declined those approvals.
- Selected-employee summary values are now 14px and labels 12px (`text-sm`/`text-xs`), while preserving the current compact responsive spacing. Earlier installed-Chrome checks verified selection, all summary fields, and desktop/mobile overflow behavior before these latest text-only refinements. No record was saved.
- Redesigned the Change Status form layout to match the user's reference mockup:
  - Updated `FieldRow.tsx` to a clean horizontal layout (`sm:w-52` left-aligned label with red asterisk, `flex-1` control container, `items-center`).
  - Increased control typing height in `change-status-form.css` to `min-height: 2.5rem` (40px) with `padding: 0.5rem` and `border-radius: 0.5rem` (`rounded-lg`), with relaxed vertical gap `space-y-3.5 sm:space-y-4` across rows.
  - Aligned all sections (`CHANGE STATUS INFO`, `CONTRACT INFO`, `EMPLOYEE INFO`, `ATTACHMENT INFO`) inside clean white cards with `#0284c7` bold uppercase headings.
  - Formatted the 11 fields in exact mockup order with circular plus `(+)` buttons for Status Type, BU, and Site; calendar picker with icon for Effective Date; search icon and chevron for Supervisor Name; and Head of Div. / Depart. selector.
  - Implemented exact requested design system dimensions: input/dropdown height 45px (44-46px range), field vertical gap exactly 14px (`space-y-[14px]` with no row-padding inflation), label-to-input gap 6px (`gap-[6px]`), horizontal padding 14px (`px-3.5` in the 12-14px range), section padding 24px (`p-6`), and border radius 6px (`rounded-[6px]`).
  - Fixed search input placeholder overlap across all SearchableSelect dropdown popups and inline search inputs by adding `!pl-9` to `SearchableSelect.tsx` and adding `.change-status-form div[class*="z-"] input` rules in `change-status-form.css`, ensuring 36px left padding so the search icon never collides with placeholder text.
  - Removed the circular plus `(+)` buttons from the Status Type, BU, and Site rows in `ChangeStatusOrgFields.tsx`, allowing the select dropdowns to fill the full input column width.
  - Aligned Save and Discard buttons in `CreateChangeStatusModal.tsx` and `EditMovementInfoModal.tsx` to match the "Change Status" trigger button (`size="lg"` / `h-11`, 44px height, `min-w-[12.5rem]`, `px-6`, `text-sm font-semibold shadow-sm`), reusing the shared `Button` component from `@/shared/components/ui/button`.
  - Redesigned `ChangeStatusEmployeeSummary.tsx` and `DetailEmployeeInfo.tsx`: increased employee photo from `size-16` (64px) to `size-20 sm:size-24` (80px–96px), and vertically stacked the employee name and `Employed` status badge directly at the bottom of the photo with centered alignment and clean border separation.
  - Decreased control height in `frontend/src/styles/change-status-form.css` from `min-height: 45px` (coarse pointer 46px) to `min-height: 36px` (`padding-top: 0.25rem`, `padding-bottom: 0.25rem`) matching the 26-36px compact specification and aligning with the existing `h-[36px]` classes in the form fields.
  - Removed duplicate "Submit Check In" button from `AttendanceReasonForm.tsx`: the primary "Check In Now" / "Check Out Now" button in `ProfileBanner.tsx` and `MobileAttendanceHeader.tsx` now connects via `form="attendance-reason-form"` to submit the reason directly, while keeping only the "Cancel" action inside the reason box.
  - Aligned Edit Change Status layout in `EditMovementInfoModal.tsx` to match `CreateChangeStatusModal.tsx`: upgraded to full-page sliding drawer with `ChangeStatusEmployeeSummary` showing the enlarged employee photo and bottom name/status badge, `max-w-7xl` layout, `ScrollToTopButton`, and `useMemo` employee resolution in `status-changes/page.tsx`.
  - Verification passed: 10/10 `frontend/tests/*change-status*.mjs` test suites passing (39 total tests), `frontend/tests/attendance-reason-flow.test.mjs` (7/7 tests passing), `npm run type-check` (0 errors), and `npm run lint` (0 errors/warnings).

### 2026-11-18: Edit Change Status matches the Add full-page UI

- User reported that editing an employee Change Status record opened a different, smaller form than Add. Applied `modern-web-guidance`, `ui-generator`, `live-coding`, and `code-analyzer`; confirmed `EditMovementInfoModal.tsx` still used the old centered `max-w-4xl` shell and lacked the Add form's scoped styling and responsive navigation offset.
- Updated `frontend/src/features/employees-hr/employees/components/overview/movements/EditMovementInfoModal.tsx` to use the same `change-status-form` full-page portal shell, sidebar-aware left offset, fixed header, `max-w-7xl` content, internal form scrolling, and shared `ScrollToTopButton` as Add. Replaced the old compact employee banner with shared `ChangeStatusEmployeeSummary`. Added the matching accessible dialog name, initial focus, Escape dismissal, and body-scroll cleanup. Existing `useEditMovementForm` initialization, existing-file display, validation, and save behavior remain connected.
- Added `frontend/tests/change-status-edit-layout.test.mjs` with four regression checks covering Add/Edit shell parity, shared summary and scrolling, accessible dismissal, and preserved edit behavior.
- Verification passed: 38/38 tests from `node --test --test-isolation=none frontend/tests/*change-status*.mjs`; `npm --prefix frontend run type-check`; full `npm --prefix frontend run lint`; focused ESLint; focused `git diff --check`; and `npm --prefix frontend run build` (3,007 modules, existing nonblocking PostCSS `from` and large-chunk warnings).
- Installed-Chrome Playwright exercised the real `/change-statuses` row action with mocked GET responses: Edit and Add had identical full-page bounds/classes at 1440x900, existing employee values and shared summary rendered, the 390x844 layout filled the viewport without horizontal overflow, and Escape closed Edit. Final browser check passed 1/1. Desktop/mobile screenshots were inspected; temporary spec, screenshots, and test output were removed. No movement save or real record write was performed.

### 2026-11-18: Change Status headers placed below the global top bar

- At the user's request, kept the global Search, Bell, and Profile bar visible above both Add and Edit Change Status. Changed the shared shell classes in `CreateChangeStatusModal.tsx` and `EditMovementInfoModal.tsx` from `top-0 z-[60]` to `top-[calc(5rem+env(safe-area-inset-top,0px))] z-30`, matching the TopBar's `min-h-20` height, safe-area padding, and higher `z-40` layer. Form headers now begin at 80px, and global Search remains usable above the form.
- Extended `frontend/tests/change-status-edit-layout.test.mjs` with a top-bar offset/stacking regression check and updated the full-page assertion in `frontend/tests/change-status-modal.test.mjs`.
- Verification passed: 39/39 Change Status tests, frontend type-check, focused ESLint for both modal components, focused diff checks, and production Vite build (3,007 modules with existing PostCSS/chunk warnings). Installed-Chrome Playwright passed 1/1 at 1440x900 and 390x844: Add/Edit start at 80px, Search/Bell/Profile remain visible, Search opens and accepts input above Add, z-indices are 30/40, and mobile has no horizontal overflow. Desktop/mobile screenshots were inspected; temporary QA artifacts were removed. No record writes were performed.

### 2026-11-18: Add/Edit Employee header placed below the global top bar

- Extended the user's Search/Bell/Profile placement request to the shared `frontend/src/features/employees-hr/employees/components/AddEmployeeModal.tsx`. The employee editor now uses the same `top-[calc(5rem+env(safe-area-inset-top,0px))] z-30` shell offset as Change Status, preserving the global TopBar at `z-40` and keeping Search usable.
- Browser diagnosis found the non-portaled employee editor inherited a 24px containing-block offset from `PageTransition`, making an 80px CSS top render at 104px. Wrapped the existing editor markup with `createPortal(modalContent, document.body)` so its fixed position is viewport-based. Autosave, tabs, exports, scrolling, and submit callbacks remain unchanged; the shared component covers both Add and Edit Employee.
- Added `frontend/tests/employee-modal-topbar-layout.test.mjs` (2 checks) for offset/stacking, body portal, header, scrolling, and submission preservation. Updated `frontend/tests/scroll-to-top-button.test.mjs` to expect the editor's new `z-30` layer.
- Final verification passed: 11/11 focused employee/header/scroll tests; `npm --prefix frontend run type-check`; focused ESLint; focused diff checks; and production Vite build (3,007 modules with existing PostCSS/chunk warnings). Installed-Chrome Playwright passed 1/1 using the real Add employee action with mocked GETs: final desktop bounds were x64/y80/1376x820, mobile bounds were x0/y80/390x764, Search accepted input above the editor, Bell/Profile remained visible, and there was no horizontal overflow. Screenshots were inspected and all temporary QA artifacts removed. No employee was saved.

### 2026-11-18: Change Status synchronizes authoritative current employee details

- User asked to resume partially implemented backend work so effective Change Status values update the employee record and employee view details no longer display joining-date snapshots. Applied `memory`, `code-analyzer`, `schema-analyzer`, `live-coding`, and `modern-web-guidance`; preserved the existing transactional movement controller/services/policies, scheduled-application worker, Prisma migration, profile refresh logic, and timeline/display work already in the worktree.
- Confirmed the intended current-data flow: one `/hr/movements` mutation stores `employee_delta`, applies due changes to `employees` in the same transaction, schedules future changes, and records audit history. Employee detail reads `/employees/:id` directly. Only `application_status === "applied"` movements effective by the Cambodia business date count as Current. Join remains immutable historical evidence and cannot rewrite current details or joining dates.
- Completed frontend integration in `status-changes/services/movementDbSync.ts`, `movementService.ts`, and `overview/movements/editMovementService.ts`: removed unsupported `employee_updated_at` from create requests (the strict backend schema accepts `employee_changes` and optional `employee_before`, not that field), and changed `fetchLatestContractForEmployee` to read only `/employees/:id`, never future/blocked/legacy movement snapshots. Create/update still use one movement request with no separate employee write.
- Finished related partial-work lint fixes: moved `editEmp` above the conditional return in `status-changes/page.tsx`, added the required branch-list dependency in `useChangeStatusForm.ts`, and used stable latest-field refs plus explicit rate-item dependencies in `useEditMovementForm.ts` without reinitializing drafts on every render.
- Updated `backend/modules/employee-relations/tests/relations.http.test.mjs` from obsolete generic-record-router mocks to the real transactional store. Added API regressions proving an applied POST changes department/position in both `employees` and `GET /employees/:id`, preserves `2020-02-03` as joining date, and rolls the employee update back when movement audit persistence fails. Legacy deletion and staff authorization now exercise the new service. Updated `backend/modules/employees/tests/support/store.mjs` to support the directory's nested, filtered, ordered, limited `employee_movements` include, removing six directory 500 failures.
- Updated frontend regression coverage in `movement-single-request.test.mjs`, `change-status-contract-info.test.mjs`, `change-status-leadership.test.mjs`, and `change-status-rate-items.test.mjs` for the canonical delta pipeline, authoritative contract prefill, current request shape, leadership mappings, and stable rate-item initialization. Tests now explicitly reject generic movement-history reads during contract prefill and unsupported create fields.
- Verification passed: 60/60 relevant Change Status/profile/single-request frontend tests; 71/71 backend relations tests; root `npm run type:all`; full frontend `npm run lint`; focused diff checks; frontend production Vite build (3,007 modules, existing PostCSS/chunk warnings); and backend `npx tsc -p tsconfig.build.json`. Employee HTTP focused result after the store fix: 64 passed, 2 known role-case failures (`Staff` received vs `STAFF` expected).
- Full backend `npm run test:http`: 443 passed and 3 known unrelated failed out of 446—two employee role-case assertions and one biometric duplicate-upsert count. No new employee directory failures remain.
- Build limitation: root build completed frontend but `prisma generate` failed with Windows `EPERM` renaming `query_engine-windows.dll.node`; standalone backend build hit the same lock. No process/server was killed. Backend production TypeScript compilation passed separately. The new Prisma migration was not applied and no live PostgreSQL employee/movement writes or live-browser save were performed; HTTP verification used the transactional test store.

### 2026-11-18: Change Status applies to the employee record; employee views show current data

- **Root cause of the 500** on `GET /api/v1/employees/directory`: `backend/prisma/schema.prisma` added five `employee_movements` columns (`employee_delta`, `application_status`, `application_error`, `applied_at`, `authorized_by`), the Prisma client was regenerated, and `employee.service.ts:134` filters on `application_status`, but migration `20261118093000_employee_movement_application` had never been applied to the remote DB (`159.223.56.237:5434`). Postgres returned `42703 column "application_status" does not exist`.
- Applying it required care: `prisma migrate deploy` failed with `P3009` because a stale failed `20260714164352_initial_schema` row exists from 2026-11-11. The database only records **3** applied migrations but has 108 tables, so its schema was provisioned outside migration history; a full deploy would replay ~187 historical migrations. Instead the migration's DDL was applied directly and idempotently (5 nullable columns, `employee_movements_application_status_check`, `idx_employee_movements_due`), then recorded with `prisma migrate resolve --applied`. **The stale `initial_schema` failure record is still present and still blocks `migrate deploy` project-wide.**
- Verified the apply pipeline against the live database inside a transaction that was deliberately rolled back (no committed writes): `MovementMutationService.create` with `{ department, position }` returned `application_status = "applied"` and the `employees` row changed in the same transaction (`DELTA_KEYS: ["position","department"]`). Legacy rows keep `application_status = NULL` and were deliberately not backfilled.
- **Why the employee detail still showed joining-date data:** the display components preferred each movement's `new_values` snapshot. For `application_status = NULL` records (all existing rows, plus every `Join` record) that snapshot was never applied to the employee row, so join-era values were rendered as if current.
- Added `movementDisplayValues(movement, employee)` and `employeeSnapshotValues(employee)` to `frontend/src/features/employees-hr/employees/components/overview/movements/movementDisplayUtils.ts`. Rule: tracked movements (`applied`/`pending`/`blocked`) keep their own snapshot as history; legacy/NULL records (including Join) resolve to the authoritative employee row.
- Wired the rule into `overview/movements/EmployeeMovementCard.tsx` (now actually uses its previously unused `employee` prop), `status-changes/components/detail/MovementHistoryGridCard.tsx`, and `status-changes/components/ViewEmployeeChangeStatusDetail.tsx`.
- Added `frontend/tests/change-status-current-employee-values.test.mjs` (5 checks: legacy→current, applied→snapshot, pending/blocked→snapshot, no-employee fallback, and all three views routed through the resolver).
- Verification passed: `npm --prefix frontend run type-check`; focused ESLint on the four source files; `node --test --test-isolation=none` across `frontend/tests/change-status-*.test.mjs` + `movement-single-request.test.mjs` (55/55); `npm --prefix frontend run build` (existing large-chunk warnings only); targeted `git diff --check`. Backend `npm run test:relations` passed 71/71 before the display change.
- **Legacy repair is a deliberate no-op.** Live data audit: 2 employees have due non-Join movements, both `application_status = NULL`. One already matches its movement. The other (`EMP d1d0e910…`) has a 2026-10-26 Promotion whose `before` only recorded `role`, while the employee row holds third-party values (`position`/`role` = "Admin / Accountant", `division` = "FINANCE", `department` = "CREATIVE"). Under the approved rule (apply only where the current value still equals the movement's `before`), **zero fields qualify**, so nothing was written — forcing the movement's `after` would overwrite newer manual data.

### 2026-11-19: Change Status form styling promoted to the global form CSS

- User asked to promote the Change Status form styling to the app-wide global form CSS. Confirmed scope in-session: all forms, but compact exceptions keep their own sizing (the 36px floor is skipped when a control already sets height or vertical padding).
- Deleted `frontend/src/styles/change-status-form.css` and removed its `@import` from `frontend/src/index.css`. The global rules now live in `frontend/src/index.css` immediately after `@tailwind utilities` so they beat Preflight but still lose to field-level Tailwind utilities.
- Baseline (element specificity with `:where` exclusions for checkbox/radio/file/hidden/range/color/image/submit/reset/button): `input`, `select`, `textarea`, `button[aria-haspopup="listbox"]` get inherited font, 14px text, 1.5 line-height, 4px block padding, 14px inline padding, 6px radius. `min-height: 36px` applies only to controls without `h-*`/`py-*` classes, repeated under `(pointer: coarse)`. Also global: `label` 14px/1.25, `h3:where(.uppercase)` 14px, `textarea { min-height: 5rem }`, and `[data-ui="rate-item-table"]` compact 0.4rem padding with 14px cells.
- Removed the old scoped icon-clearance and popover-search overrides. Field-level `!pl-9`/`!pl-10`/`!pl-10` utilities now provide search-icon clearance and dropdown search inputs keep their own compact sizing.
- Updated `frontend/tests/change-status-typography.test.mjs` to assert the baseline in `index.css` (including the `select:not([class*="h-"]):not([class*="py-"])` gating) and that the old import is gone.
- Verification: `node --test --test-isolation=none frontend/tests/*change-status*.test.mjs frontend/tests/movement-single-request.test.mjs` -> 56/56; `npm --prefix frontend run build` succeeded (existing large-chunk warnings only); installed-Chrome computed-style probe against the built `/login`: plain native input/select render 14px text, 6px radius, 36px min-height, 14px/4px padding; plain textarea renders 80px min-height; the styled login input kept h-12/pl-11/rounded-md (48px height, 44px left padding, 10px radius) and its label kept 13px, proving utilities still win. Preview server stopped and the temporary probe script deleted.
- Unrelated working-tree edits in `frontend/src/features/recruitment-onboarding/offboarding/exits/components/ExitTable.tsx` and `ExitTableRow.tsx` were present before/around this task and were not touched.

### 2026-11-19: Exit form adopted the Change Status full-page form style

- User asked to apply the Change Status form style to the Exit form. Converted `frontend/src/features/recruitment-onboarding/offboarding/exits/components/ExitFormModal.tsx` from a centered `max-w-3xl` modal into the shared full-page shell: body portal, `useSidebar` left offset (64/260, 0 below 1024px), `fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30` with `border-l`, `bg-white font-display`, Back header with title and business unit, scrollable `max-w-7xl` form body, shared `ScrollToTopButton`, shared `Button size="lg"` Save/Cancel footer, Escape close and body-scroll lock.
- Reworked all five exit section components (`modal/ExitEmployeeSection.tsx`, `ExitInfoSection.tsx`, `ExitContractSection.tsx`, `ExitSeveranceSection.tsx`, `ExitAttachmentSection.tsx`) into Change Status-style cards: `bg-white dark:bg-card rounded-2xl border border-slate-200/80 p-6 shadow-xs`, `h3.text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5`, and `space-y-[14px]` rows. Field labels/controls now use the existing `FieldRow` component imported from `@/features/employees-hr/employees/components/change-status/FieldRow` (no duplicate component created).
- Controls switched from `px-3.5 py-2.5 rounded-lg ... text-xs` to the global baseline classes `h-[36px] ... rounded-[6px] ... text-sm` with `#0284c7` focus rings; severance amount inputs matched to 36px, attachment drop zone matched to the Change Status dashed card style. Existing i18n keys were preserved, including the `Serverance Pay Info` typo key and `Exit Info` (not a new `EXIT INFO` key).
- Added `frontend/tests/exit-form-layout.test.mjs` (4 checks: shell, cards, 36px/6px/14px controls, preserved submit/upload/options flow).
- Verification: 53/53 exit + change-status unit tests; `npm --prefix frontend run type-check`; full `npm --prefix frontend run lint`; `npm run check:lines` (ExitFormModal 199 non-empty lines, under the 200 warning); production Vite build (existing chunk warnings only); installed-Chrome Playwright against the real `/exit` page with mocked API calls confirmed the dialog opens at y=80 with z-index 30 and Poppins font, all five section cards have 16px radius, the first select and the employee search input render 36px high with 14px text, 6px radius, 14px left padding, and the 390x844 viewport has no horizontal overflow. Temporary spec/config/screenshots/test-results were deleted.

### 2026-11-19: Exit form shows the shared Change Status employee summary on selection

- User asked that selecting an employee in the Exit form show the same summary display used by Change Status, and to pick the suitable skill. Applied `ui-generator` (existing app UI work) after reading the existing Change Status implementation.
- Reused the existing component rather than duplicating it: `ExitFormModal.tsx` now imports `ChangeStatusEmployeeSummary` from `@/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSummary` and renders `{summaryEmployee && <ChangeStatusEmployeeSummary employee={summaryEmployee} />}` directly after `ExitEmployeeSection`, matching Change Status placement.
- Employee resolution: `const summaryEmployee = selectedEmp ?? editing?.employees ?? null`, where `selectedEmp` is the directory row for `form.employee_id` (directory carries `division`, `site`/`work_locations`, `line_manager`, `employment_type`, `status`, `join_date`) and the edit payload is only a fallback. `GET /employees/directory` includes inactive but non-deleted employees, so edit mode resolves too.
- `modal/ExitEmployeeSection.tsx`: removed the old inline `Selected: … Clear` chip (duplicated by the summary card) and the now-unused local `selectedEmp` state. Added a clear (×) button inside the search input (shown when `form.employee_id` is set) plus a `Toggle employee list` aria-label/`aria-expanded` on the chevron, with `pr-16` so icons never overlap the text.
- Extended `frontend/tests/exit-form-layout.test.mjs` with a summary-card regression test (import, fallback chain, render condition, chip removal, clearSelection helper).
- Verification: 54/54 exit + Change Status unit tests; type-check; full ESLint; `npm run check:lines` (ExitFormModal 195 non-empty, ExitEmployeeSection 164); production Vite build; installed-Chrome Playwright against the real `/exit` page with mocked directory data confirmed the summary is hidden before selection, appears after choosing an employee with avatar, name, Employed badge, Employee Code/Position/Division/Department/BU/Supervisor/Site/Joining Date/Employee Type values, disappears and clears the input via the × control, and stays within a 390x844 viewport without horizontal overflow. Temporary spec/config/screenshots removed.

### 2026-11-19: Exit form employee search typed only one character (focus steal) fixed

- User reported that the Exit form's Employee Name field could not be typed into ("here cannot type to search"). Reproduced with Playwright against the real `/exit` page: only the first keystroke registered, then `document.activeElement` became the `change-status-form` dialog div.
- Root cause: `form` state lives in `ExitPage`, so every keystroke re-renders the page and passes a fresh inline `onClose` to `ExitFormModal`. The modal's body-scroll/Escape/focus effect listed `onClose` and `saving` in its dependency array, so it re-ran per keystroke and `dialogRef.current?.focus()` pulled focus out of the employee search input.
- Fix in `exits/components/ExitFormModal.tsx`: keep the latest `saving`/`onClose` in `savingRef`/`onCloseRef`, read them inside the handler, and reduce the effect deps to `[isOpen]`. Escape dismissal and the body scroll lock/restore behavior are unchanged.
- Added a regression check to `frontend/tests/exit-form-layout.test.mjs` asserting the ref pattern, the `Escape` handler using `savingRef.current`/`onCloseRef.current`, and the `[isOpen]`-only dependency array (and that the old three-dep array is gone).
- Verification: `node --test --test-isolation=none` over exit + change-status suites -> 55/55; frontend type-check; full ESLint; `npm run check:lines` (ExitFormModal 199 non-empty); production Vite build. Installed-Chrome Playwright re-verified: typing "sok" keeps focus (`toBeFocused`), value is "sok", suggestions narrow 2 -> 1 row, backspacing restores both rows, typing "kim" and choosing a row fills the name and shows the summary card, typing again clears it, and Escape closes the dialog. Temporary spec/config/screenshot deleted.
- Latent same-pattern risk noted (not changed): `CreateChangeStatusModal` still lists `form.submitting` and `onClose` in its effect deps; it does not currently bite because its form state is internal to the modal.

### 2026-11-19: Full-page forms appear in place instead of sliding in (opening glitch)

- User reported a "glitch style" when the Exit form opens, and said the same happens on every page using that form. Captured the real `/exit` open sequence with Playwright (0/40/90/120/210ms frames plus per-frame geometry at 900/1024/1280/1440): the settled layout has no overlaps at any of those widths, but the shared shell played `.animate-fullscreen-cover` (`powerpointFullScreenCover`), a 280ms `translateX(100%)` slide that drags the 1376px-wide opaque panel across the page and produces the torn/overlapping frames the user saw.
- Removed `animate-fullscreen-cover` from every full-page form shell so they appear in place: `employees/components/CreateChangeStatusModal.tsx`, `employees/components/overview/movements/EditMovementInfoModal.tsx`, `recruitment-onboarding/offboarding/exits/components/ExitFormModal.tsx`, and `employees/components/AddEmployeeModal.tsx`. `transition-[left] duration-300` is kept so the sidebar-aware offset still animates on resize; `.animate-fullscreen-cover` itself remains defined in `frontend/src/styles/animations.css` (now unreferenced) in case another surface wants it.
- Updated tests: `frontend/tests/change-status-edit-layout.test.mjs` shell string plus explicit `doesNotMatch(animate-fullscreen-cover)` for both Change Status modals; `frontend/tests/exit-form-layout.test.mjs` asserts the Exit shell has no cover animation.
- Verification: 57/57 focused tests (exit, exit-global-controls, change-status-*, employee-modal-topbar-layout); frontend type-check; full ESLint; production build; Playwright frame sampling now reports `anim: "none"` with the dialog pinned at x=64/y=80/width 960 from the first animation frame at 1024x768. Temp specs and screenshots removed.

### 2026-11-19: Full-page forms were sitting under the sidebar (root cause of the opening glitch)

- User reported the open glitch was still visible after removing the cover animation, on every page using the full-page form shell. Reproduced the real geometry with Playwright frame sampling (390/767/768/900/1023/1024/1280/1920 x sidebar collapsed/expanded) plus `document.elementFromPoint` probes at the panel's corners.
- **Root cause found:** the four full-page forms hard-coded `leftOffset = collapsed ? 64 : 260` and switched to the mobile layout below `1024px`, but the real rail is `.workspace-sidebar` at `72px / 280px` (z-index 50) and is visible from `768px` (`@media (min-width: 768px)`). So every form sat 8-20px underneath an opaque sidebar that paints above it, and between 768 and 1023px the whole 72/280px sidebar overlapped the form. Fixed by exporting `SIDEBAR_WIDTH = { collapsed: 72, expanded: 280 }` and `SIDEBAR_BREAKPOINT = 768` from `components/layout/SidebarContext.tsx`, using them in `AppLayout.tsx` and all four forms.
- Also removed the remaining mount-time animation class from every form (`animate-fullscreen-cover`, from `CreateChangeStatusModal`, `EditMovementInfoModal`, `ExitFormModal`, `AddEmployeeModal`) and added `hooks/useDeferredTransitions.ts`, which enables `transition-[left]` only after two `requestAnimationFrame`s so a panel can never animate its initial position.
- Body scroll-lock in the three portaled forms now runs in `useLayoutEffect` instead of `useEffect`, so the page is locked before the panel's first paint.
- Verification: `elementFromPoint` probes inside the panel (top-left corner, header left, header centre, 4px below the top bar) now report the form's own header at all 16 viewport/sidebar combinations — previously they reported `sidebar-brand`. Per-frame sampling shows one static x/y/w per opening with `animation-name: none`. Focused suites 64/64; `npm run test` 235/238 (the 3 remaining failures are pre-existing and unrelated: `employee-full-form-import.test.mjs` has a `frontend/frontend/...` path bug, and the other two pass when run individually). Type-check, full ESLint, `npm run check:lines`, and production build pass.

### 2026-11-19: Full-page forms now cover the entire page area and expand to full width

- User clarified the requirement with a screenshot: when the form opens it must cover the **entire page area** below the global Search/Bell/Profile bar, so the page's own header, filters and table never show around it.
- Implemented a structural guarantee rather than only position math: each of the four full-page forms now renders a sibling backdrop `<div aria-hidden="true" className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white" />` inside the portal, with the panel at `z-30` on top. The backdrop spans the full width, so no page content can leak even if the sidebar offset is momentarily different. Stacking: page content < backdrop (20) < panel (30) < top bar (40) < sidebar (50).
- Changed the portal root of `ExitFormModal`, `CreateChangeStatusModal`, `EditMovementInfoModal` and `AddEmployeeModal` from a single `<div>` to a fragment containing backdrop + panel, and moved `ScrollToTopButton` inside the panel.
- Removed the content width cap so the form actually expands: `mx-auto w-full max-w-7xl space-y-4` -> `className="w-full space-y-4"` in the three Change Status-style forms, and `items-start max-w-7xl mx-auto w-full` -> `items-start w-full` in `AddEmployeeModal`. Cards now fill the panel at every width instead of leaving a large empty gutter on wide screens.
- Updated assertions: `tests/change-status-modal.test.mjs`, `tests/change-status-edit-layout.test.mjs` and `tests/exit-form-layout.test.mjs` now check `className="w-full space-y-4"` and the `left-0 right-0 bottom-0 z-20 bg-white` backdrop instead of `max-w-7xl`.
- Verification: Playwright coverage probes at 1280x820, 1920x1080 and 390x844 sampled 20+ points inside the covered area (including the strip left of the panel and the bottom edge) and found zero elements outside the form/sidebar/top bar; screenshots confirmed the form fills the area at all three sizes. 64/64 focused tests, type-check, full ESLint, line limits and production build pass. `npm run test` reports 4 pre-existing failures unrelated to this work (employee-full-form-import path bug, a role-case assertion, a shortcut assertion, and `AddEmployeeExportMenu` which has uncommitted edits from the user's own worktree changes).

### 2026-11-19: Scroll-to-top control removed from the employee page

- User asked to remove the floating circular scroll-to-top control from the employee page (screenshot showed it overlapping the employee directory table at the bottom-right).
- `components/layout/AppLayout.tsx`: the global `<ScrollToTopButton />` is now rendered conditionally via `const showScrollToTop = location.pathname !== "/employees";` so it is hidden on the employee directory only and unchanged everywhere else.
- `frontend/tests/scroll-to-top-button.test.mjs`: still asserts exactly one mount in the layout, plus the new `showScrollToTop` guard for `/employees`.
- Verification: Playwright at 1280x620 against the real `/employees` page (scrolled to the bottom) found 0 elements matching the `Scroll back to top` button, while `/exit` still renders 1. Screenshot inspected. Type-check, ESLint, the scroll-to-top suite (3/3) and the production build pass.

### 2026-11-19: Change Status, Exit, Warning, Complaint create buttons matched to Add Employee

- At the user's request, made the primary create buttons in Change Status, Exit, Warning, and Complaint follow the Employee Directory Add Employee button for color and size, with a leading add icon (user chose `ri-add-line` for all four).
- Removed the per-header `size="lg"` and `className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"` overrides from `frontend/src/features/employees-hr/status-changes/components/MovementsHeader.tsx`, `frontend/src/features/employees-hr/warnings/components/DisciplinaryHeader.tsx`, `frontend/src/features/recruitment-onboarding/offboarding/exits/components/ExitHeader.tsx`, and `frontend/src/features/employees-hr/complaints/components/ComplaintHeader.tsx`. Each button is now `<Button type="button" onClick={...}><AppIcon className="ri-add-line size-4" />{label}</Button>`; ComplaintHeader gained the AppIcon import. Headers, permission gating, three-dot settings menus, filter bars, and modal footers were left unchanged.
- Added `ri-add-line` to the AppIcon registry in `frontend/src/shared/components/ui/app-icon.tsx` using `@fluentui/svg-icons/icons/add_20_regular.svg`. Without the mapping, unknown ri keys silently fall back to the apps-grid icon, so check the registry before using any new ri-* name.
- Updated source-assertion tests: `frontend/tests/movements-header.test.mjs`, `frontend/tests/exit-global-controls.test.mjs`, and `frontend/tests/warning-complaint-global-controls.test.mjs` now assert the default shared Button, the `ri-add-line` icon, and absence of `size="lg"`/`min-w-[12.5rem]`.
- Verification passed: 19/19 focused header tests, frontend `npm run type-check`, focused ESLint on the five changed source files, and `npm run build` (existing >1000 kB chunk warnings only). Full `npm test` ran 240 tests with 236 passing; the 4 failures are pre-existing and unrelated (`MobileQuickShortcutsCard.tsx` missing, `frontend/frontend/...` path bug in employee-full-form-import, historical card/export-menu assertions; none touch these files).
- Installed-Chrome Playwright check against `vite preview` with mocked `/api` and a bootstrap-admin session measured every primary button: Add employee, Change Status, Exits, Warnings, Complaints/Suggestions all render 40px high, 8px/16px padding, 14px text at weight 500, 10px radius, background rgb(47,87,218), with a 16x16 add glyph; zero console errors. Temporary QA scripts/screenshots were deleted.

### 2026-11-19: Attendance records filter bar migrated to the global FilterToolbar

- At the user's request, applied the Employee Directory global filter layout/style to the Attendance records page.
- `frontend/src/shared/components/ui/filter-toolbar.tsx` gained an optional `className` (merged with `cn`) so consumers can drop the trailing divider when the toolbar is the last child of a card.
- Rewrote `frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceControlBar.tsx` around `FilterToolbar`: rounded-xl card with an "Attendance Records" title row and record count, shared search input, `Filters` toggle button (`variant={showFilters ? "secondary" : "outline"} size="sm"` with `ri-filter-3-line` and active-count badge), Export action, a quick-filter row with a native status `<select className={filterSelectClassName}>` built from `STATUS_CONFIG`, and the date range picker, plus a `Clear Filters` ghost button when filtered. The org flyout (`FilterFlyoutMenu`) now lives in the advanced panel, mirroring `EmployeesFilterDropdown` on the employee page.
- Restyled `AttendanceDateRangePicker.tsx` into the global 36px `rounded-md` chip (bordered group with prev/next arrow segments and primary-filled active state) and `AttendanceExportMenu.tsx` into the shared `Button` outline/sm "Export" trigger with a right-aligned menu. Filter behavior, presets, and export callbacks were preserved.
- Deleted now-unused `components/AttendanceFilterSelects.tsx` and `components/filters/StatusPillDropdown.tsx` (verified no remaining references).
- Verification: frontend `type-check`, full `npm run lint`, `npm run build`, and 19/19 shared filter/header node tests passed. Installed-Chrome Playwright with mocked attendance APIs confirmed the card renders (title + "N records", search left, Filters/Export right, 36px status select, 36px date chip), the advanced panel opens with the org flyout, the date popover opens, no console/page errors, and no horizontal overflow at 420px (section 380px wide, scrollWidth 420 = viewport). Temporary QA files removed.

### 2026-11-19: Time Requests filter bar migrated to the global FilterToolbar

- At the user's request, continued the Employee Directory global filter rollout on the Attendance page. The Attendance Records view was already migrated in the prior session; this entry covers the remaining live filter bar on that page, the Time Requests view (`/attendance?view=time-requests`).
- New `frontend/src/features/attendance-scheduling/attendance-logs/components/time-requests/useTimeRequestFilterOptions.ts`: `useTimeRequestFilterOptions(requests, sources)` moves the per-list option derivation (branches, work locations, divisions, departments, positions, employee types, employee levels, status options) out of the filter row so the shared `FilterFlyoutMenu` can consume it from the toolbar.
- Rewrote `TimeRequestToolbar.tsx` to match the employee/leave pattern: `section` card `overflow-hidden rounded-xl border border-border bg-card shadow-sm`, header row with "Time Requests" title and a "N request(s)" count, then `FilterToolbar className="border-b-0"` with search left (`Search employee or reason...`), actions right (Filters toggle with `ri-filter-3-line` and active-count badge, outline `Export` Button, destructive bulk-delete Button when rows are selected), quick filters (date + status chips plus ghost `Clear Filters`), and the org `FilterFlyoutMenu` in the advanced panel (`advancedId="time-request-filters"`).
- Rewrote `TimeRequestListFilters.tsx` as date + status chips only: legacy `rounded-full` pills and the embedded org flyout/reset were removed; chips now use `flex h-9 items-center gap-1.5 rounded-md border` with a primary-filled active state, popovers use `bg-card`, and Apply/Cancel use the shared `Button`. Multi-status checkbox behavior, date presets, custom range validation, and outside-click/Escape handling are preserved.
- Added `countActiveTimeRequestFilters()` to `timeRequestFilters.ts` (date preset/range, status list, seven employee categories).
- Added `frontend/tests/attendance-global-filter-toolbar.test.mjs` (5 tests) asserting the shared toolbar structure on both Attendance filter bars, the time-request chip shape, the derived-options hook, and the `rounded-xl` table card.
- Verification: frontend `npm run type-check` passed; focused ESLint on all five changed files passed; focused node tests 13/13 (`attendance-global-filter-toolbar` + `global-filter-toolbar`); full `npm test` 241/245 passing with the 4 pre-existing unrelated failures (`MobileQuickShortcutsCard.tsx` missing, `frontend/frontend/...` path bug, historical card assertions, AddEmployeeExportMenu CSV assertions); `npm run build` built the frontend (existing >1000 kB chunk warnings) but the root build then failed at `prisma generate` with `EPERM` renaming the locked query engine DLL, which is environmental and unrelated.
- Installed-Chrome Playwright against `vite preview` with mocked APIs passed on desktop 1440x900 and mobile 420x900: the "Time Requests" card, "1 request" count, search box, Filters/Export buttons, 36px date and status chips, advanced panel with the Filter flyout, and the date dialog all behaved, with no page errors; mobile had zero horizontal overflow. Temporary spec/config/screenshots and the preview process were removed; pre-existing `.tmp` files were left untouched. No real employee records were read or written.

### 2026-11-19: Attendance org flyout clipped behind records table fixed

- User reported that clicking the `Filter` button in the Attendance Records advanced filter panel rendered the org flyout behind the employee attendance records table.
- Root cause: `AttendanceControlBar.tsx` and `TimeRequestToolbar.tsx` wrapped the shared `FilterToolbar` in a card with `overflow-hidden`. That clipped the absolutely-positioned `FilterFlyoutMenu` panel (and the `TimeRequestListFilters` date/status popovers) at the card's bottom edge, so the records card below painted over the panel.
- Removed `overflow-hidden` from both section wrappers; the cards keep `rounded-xl border border-border bg-card shadow-sm`. This matches the Employee Directory and Leave pages, whose filter cards never clip their flyouts.
- Verification: frontend `npm run type-check` passed, focused ESLint on both files passed, 13/13 focused filter tests passed, frontend production build passed. Installed-Chrome Playwright at 1440x900 with mocked attendance records clicked Filters then Filter and confirmed via `document.elementFromPoint` that the flyout's own content is the top element at its center, the panel is fully opaque after the 100ms fade, and it paints over the table rows. Temporary spec/config/screenshot and the preview server were removed; pre-existing `.tmp` files untouched.

### 2026-11-19: Attendance header subtitle removed

- At the user's request, removed the Attendance page subtitle `Track daily employee check-ins, work hours, attendance history, and log manual entries.` from `frontend/src/features/attendance-scheduling/attendance-logs/components/AttendanceHeader.tsx` (it rendered under the "Time & Attendance Hub" title in the records sub-view only).
- The breadcrumb, H1, "Historical Logs" pill, live clock card, and the Attendance Logs / Time Request dropdown were left unchanged.
- Verification: frontend `npm run type-check`, focused ESLint on the header, and production build passed. Installed-Chrome Playwright at 1440x900 with mocked attendance APIs asserted the subtitle text has 0 matches while the "Time & Attendance Hub" heading and the Attendance Records card still render; screenshot inspected. Temporary spec/config/screenshot and the preview server were removed.

### 2026-11-19: Attendance live clock card removed and its ticker deleted

- At the user's request, removed the live clock card (`HH:MM:SS` + `Thu, Nov 19`) from the Attendance header. It rendered only in the records sub-view next to the Attendance Logs dropdown.
- Removed the clock block from `AttendanceHeader.tsx` and deleted the now-unused `getUiLocale` import and `currentTime` prop there.
- Removed `currentTime` from `AttendanceFullViewOverlay.tsx` (prop + the pass-through to `AttendanceHeader`), from both `<AttendanceHeader>` / `<AttendanceFullViewOverlay>` call sites in `attendance-logs/page.tsx`, and from the `useAttendanceData` return.
- Removed the `const [currentTime, setCurrentTime] = useState(new Date())` state and the 1-second `setInterval` ticker in `frontend/src/features/attendance-scheduling/attendance-logs/hooks/useAttendanceData.ts`; the mount-tracking effect keeps `isMountedRef` handling without the timer. This also stops the whole attendance page from re-rendering every second.
- Verification: root `npm run type:all` passed (frontend and backend), focused ESLint on the four changed files passed, related node tests 17/17 passed, frontend production build passed. Installed-Chrome Playwright at 1440x900 with mocked APIs asserted no `HH:MM:SS` text and no weekday/date clock line remain, the Attendance Logs button and Attendance Records card still render, the `h1` markup is unchanged across a 2.2s window (ticker gone), and no page errors occurred. Temporary spec/config/screenshot and preview server were removed.

### 2026-11-19: Leave Requests filter bar adopted the global Employee filter card

- At the user's request, applied the Employee Directory global filter style to the Leave Requests filter bar (`/leave`, Leave Requests tab).
- `frontend/src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx`: the bar already used the shared `FilterToolbar`; replaced the plain `overflow-hidden` wrapper div with `<section aria-label="Leave Requests" className="rounded-xl border border-border bg-card shadow-sm">`, added the employee-style card header row (`<h2 className="text-sm font-semibold text-foreground">Leave Requests</h2>` plus a right-aligned `N request(s)` count derived from `filteredRequests`), and gave the toolbar `className="border-b-0"`. Removing `overflow-hidden` also fixes the org `LeaveOrgFilterDropdown` flyout being clipped behind the table (same class of bug as entry 104 on Attendance).
- `LeaveRequestsTabContent.tsx`: table shell changed from `bg-transparent lg:bg-white rounded-3xl lg:border lg:border-border lg:shadow-2xs` to `bg-transparent lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:shadow-sm`; mobile card view stays transparent.
- Extended `frontend/tests/global-filter-toolbar.test.mjs` with a test asserting the leave section shell, title heading, `border-b-0`, absence of `overflow-hidden`, and the global `lg:` table card classes.
- Verification: frontend `npm run type-check`, root `npm run lint`, frontend production build all passed; focused node tests 14/14 (`global-filter-toolbar` + `attendance-global-filter-toolbar`); full `npm test` 242/246 with the same 4 pre-existing unrelated failures.
- Installed-Chrome Playwright at 1440x900 and 420x900 against `vite preview` with mocked `/leaves` and `/leaves/team`: `region "Leave Requests"` exposes the h2 title, `N requests` count, 36px status/leave-type selects, Filters + Export actions, 12px card radius, advanced panel opens, and `document.elementFromPoint` confirms the org flyout paints above the table with no page errors or horizontal overflow. Temporary specs/configs/screenshots and both preview servers were removed.

### 2026-11-19: Leave header buttons adopted the employee global button style

- At the user's request, made the Leave page top actions follow the Employee Directory header (the global button/header pattern).
- `frontend/src/features/leave-holidays/leave/components/LeaveHeader.tsx`: rewritten from a custom flex header + hand-rolled dropdown (custom `setTimeout` click-outside, `rounded-xl` `hover:bg-[#1d3066]` trigger, white panel) to the EmployeesHeader structure: `<header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">`, eyebrow `mb-2 text-xs font-medium tracking-wide text-primary` ("Leave Management"), `h1` `text-2xl font-semibold tracking-tight text-foreground sm:text-3xl`, and an actions row `flex shrink-0 items-center gap-2`.
- The "Leaves" trigger is now the shared `<Button type="button">` (default variant, 43px-ish 40px/h-10, rounded-md, `ri-add-line` icon) inside Radix `DropdownMenu`, with `DropdownMenuContent align="end" className="w-72 rounded-lg"` and `DropdownMenuItem`s for Create New Leave, Submit Leave Request, Submit Leave Request for Member, Leave Setting, and Leave Deductions. All handlers/props unchanged; the manual click-outside effect and `isDropdownOpen` state were deleted.
- `LeaveExportMenu.tsx`: trigger replaced with the shared `Button variant={open ? "secondary" : "outline"} size="sm"` (employee/leave-filter export style) and the panel normalized to the employee w-48 `rounded-md` menu with `.pdf`/`.xlsx` hints. The `size` and `className` props were removed; `LeaveFilterBar` no longer passes `size="compact"`, so the filter-bar Export now matches the employee filter bar exactly.
- Added `ui.Filters` and `ui.Time Requests` to both `frontend/src/i18n/local/en/ui.ts` and `.../km/ui.ts` (they were reported missing by `npm run check:i18n` after the Attendance/Time-Request work).
- Extended `frontend/tests/global-filter-toolbar.test.mjs` with a test asserting the shared `Button`/`DropdownMenu` imports, employee header layout/typography strings, the `ri-add-line` trigger, absence of the old custom classes, and the shared export Button in `LeaveExportMenu`.
- Verification: frontend `npm run type-check`, root `npm run lint`, production build, and focused node tests 15/15 passed; full `npm test` 243/247 with the same 4 pre-existing unrelated failures. Installed-Chrome Playwright measured the "Leaves" button and the employee "Add employee" button as identical computed height/radius/background/color/font-size/weight/padding, confirmed the 36px Export trigger, the Radix menu with all five items (no wrapping at w-72), correct header at 420px with no horizontal overflow, and zero page errors. Temporary specs/config/screenshots and the preview server were removed.

### 2026-11-19: Export button removed from the Leave page header

- At the user's request, removed the Export button that sat next to the Leaves button in the Leave page header.
- `frontend/src/features/leave-holidays/leave/components/LeaveHeader.tsx`: dropped the `<LeaveExportMenu />` render and its imports (`LeaveExportMenu`, `LeaveRequest`), and deleted the now-unused `filteredRequests` and `onToast` props. The header now renders only the eyebrow, `h1`, and the primary `Leaves` dropdown (shared `Button` + Radix `DropdownMenu`).
- Updated call sites: `LeaveHubView.tsx` no longer passes `filteredRequests`/`onToast`; `leave/page.tsx` partner-blocked preview passes only `onLeaveTodayCount` and `onRequestLeave`.
- The Export menu remains on the Leave Requests filter bar (`LeaveFilterBar.tsx` -> `LeaveExportMenu`), which keeps the shared `Button outline/sm` trigger.
- `frontend/tests/global-filter-toolbar.test.mjs`: added `assert.doesNotMatch(leaveHeader, /LeaveExportMenu/)`; the export-Button assertion still covers `LeaveExportMenu.tsx`.
- Verification: `npm run type:all`, root `npm run lint`, frontend production build, and focused tests 10/10 passed; full `npm test` 243/247 with the same 4 pre-existing unrelated failures. Installed-Chrome Playwright at 1440x900 with mocked leave APIs confirmed the `main header` contains the `Leaves` button only (0 Export buttons, 40px height) while the `Leave Requests` region still exposes an Export button; no page errors. Temporary spec/config/screenshot and preview server removed.

### 2026-11-19: Leave settings moved to an employee-style actions button

- User asked where the Leave settings action near the Leaves button went. It had been living only inside the `Leaves` dropdown; at the user's request it is now a dedicated header button matching the Employee Directory header's `...` more-actions control.
- `frontend/src/features/leave-holidays/leave/components/LeaveHeader.tsx`: removed the `Leave Setting` item from the `Leaves` dropdown and added a second `DropdownMenu` after it with `<DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={$ui("Leave settings")}><AppIcon className="ri-more-line" /></Button>` plus `<DropdownMenuContent align="end" className="w-56 rounded-lg">` containing a single `Leave Setting` item wired to `onOpenLeaveSettings`, gated by `canManageSettings && onOpenLeaveSettings`. The `Leaves` dropdown keeps Create New Leave, Submit Leave Request, Submit Leave Request for Member, and Leave Deductions (super admin).
- Added `ui.Leave settings` to both `frontend/src/i18n/local/en/ui.ts` and `.../km/ui.ts` for the icon button's accessible name.
- `frontend/tests/global-filter-toolbar.test.mjs`: the leave header test now also asserts the outline/size="icon" trigger with `aria-label={$ui("Leave settings")}` and the `ri-more-line` icon.
- Verification: frontend `npm run type-check` passed, focused ESLint on all five leave files passed, focused node tests 15/15 passed, and the production build passed. Installed-Chrome Playwright at 1440x900 with mocked leave APIs confirmed the 40x40 settings button sits to the right of the 40px `Leaves` button, opens a one-item `Leave Setting` menu, the Leaves dropdown no longer duplicates that item, and no page errors occurred. Temporary spec/config/screenshot and the preview server were removed.
- Note: concurrent worktree work (an attendance-logs refactor adding `attendanceRecordSelection.ts`, `useAttendanceFilterPersistence.ts`, `useAttendanceFilterUrlState.ts`, `useTimeLogEmployeeSchedule.ts`, etc. and editing `useAttendanceFilters.ts`/`useCreateTimeLog.ts`) is in flight. It briefly broke `npm run type:all` mid-write and leaves one `react-hooks/exhaustive-deps` warning in `useCreateTimeLog.ts` that fails `npm run lint`. Those files were left untouched.

### 2026-11-19: Leave summary card strip removed

- At the user's screenshot-based request, removed the four-card `Leave Balance` / `On Leave Today` / `Pending Review` / `Total Approved` summary strip. Source tracing confirmed its sole mount was `frontend/src/features/leave-holidays/leave/components/LeaveHubView.tsx` on `/leave`, not `AttendancePage` on `/attendance`; only that exact strip was removed.
- Removed the `LeaveStatsRow` import and render from `LeaveHubView.tsx`. The Leave header, navigation tabs, filters, request content, and statistics used by those remaining controls are unchanged. The standalone `LeaveStatsRow.tsx` implementation was left intact.
- Added a regression check to `frontend/tests/global-filter-toolbar.test.mjs` requiring `LeaveStatsRow` to remain absent while `LeaveTabsBar` remains mounted.
- Verification passed: focused Node suite 11/11; frontend `npm run type-check`; focused ESLint with `--max-warnings 0`; targeted `git diff --check`; and frontend production `npm run build` (3,017 modules, existing nonblocking PostCSS `from` and large-chunk warnings).
- Installed-Chrome Playwright exercised the production `/leave` route with fictional mocked APIs at 1440x900 and 390x844. The unique card labels/captions were absent; the Leaves button, Leave Requests region, tabs, and filters remained; neither viewport had horizontal overflow and no page errors occurred. Screenshot inspected. An initial broad `Pending Review` text assertion matched unrelated request-status UI, so QA was narrowed to the removed cards' unique labels/captions. No real HR records were read or written.
- Temporary QA script/screenshot were removed and the preview server stopped. Other concurrent worktree changes were preserved.

### 2026-11-19: Leave Deductions removed from Leaves dropdown

- At the user's screenshot-based request, removed `Leave Deductions` from the Leaves dropdown while retaining `Create New Leave`, `Submit Leave Request`, and `Submit Leave Request for Member`.
- Updated `frontend/src/features/leave-holidays/leave/components/LeaveHeader.tsx`: removed the menu item plus the now-unused `onOpenLeaveDeductions` and `isSuperAdmin` props. Removed the corresponding callback wiring from `LeaveHubView.tsx`; the Balances & Entitlements tab and its underlying functionality remain unchanged.
- Extended `frontend/tests/global-filter-toolbar.test.mjs` to reject the removed label/prop in the header and its callback in the hub.
- Verification passed: focused Node suite 11/11; focused ESLint for both changed components with `--max-warnings 0`; targeted `git diff --check`; and frontend production `npm run build` (3,018 modules, existing nonblocking PostCSS `from` and large-chunk warnings).
- Full frontend `npm run type-check` is blocked by unrelated concurrent code: `src/features/leave-holidays/leave/components/form/LeaveFormEmployeeSection.tsx:58` reports TS17002, `Expected corresponding JSX closing tag for 'LeaveFormSection'`. That form file was not edited for this menu-removal task.
- Installed-Chrome Playwright exercised the production `/leave` dropdown with fictional mocked APIs. It found exactly the three remaining menu items and no Leave Deductions item; ArrowDown opened the menu, Escape closed it and restored trigger focus, and the 390x844 viewport had no horizontal overflow or page errors. Screenshot inspected. An initial QA assertion expected a closed Radix menu to be immediately unmounted; changing it to wait for the hidden state resolved the harness issue without a production change.
- Temporary QA script/screenshot were removed and the preview server stopped. Other concurrent worktree changes were preserved.

### 2026-11-19: Balances and Entitlements removed from Leave hub

- At the user's screenshot-based request, removed `Balances & Entitlements` from the Leave hub while preserving Leave Requests and Leave Calendar.
- `frontend/src/features/leave-holidays/leave/components/LeaveTabsBar.tsx`: removed the Balances tab from desktop/mobile options and narrowed active-tab types to `requests | calendar`.
- `frontend/src/features/leave-holidays/leave/hooks/useLeaveFilters.ts`: removed Balances from initial and synchronized URL tab state. Invalid or legacy values, including `?tab=balances`, now fall back to `requests`.
- `frontend/src/features/leave-holidays/leave/components/LeaveHubView.tsx`: removed the Balances panel import/mount, its permission-redirect branch, and obsolete employee-request callback prop. `frontend/src/features/leave-holidays/leave/page.tsx` removed the corresponding now-unused callback and hub prop. Balance calculation hooks used elsewhere and the standalone Balances component file were not deleted.
- Extended `frontend/tests/global-filter-toolbar.test.mjs` with regression assertions covering tab, panel, types, and URL fallback removal.
- Verification passed: focused Node suite 12/12; full frontend `npm run type-check`; focused ESLint on all four changed source files with `--max-warnings 0`; targeted `git diff --check`; and frontend production `npm run build` (3,017 modules, existing nonblocking PostCSS `from` and large-chunk warnings).
- Installed-Chrome Playwright exercised production `/leave?tab=balances` with fictional mocked APIs. The old URL displayed Leave Requests; Balances tab/panel/search were absent; desktop Requests/Calendar switching worked; the 390x844 mobile selector contained exactly `requests` and `calendar`; no horizontal overflow or page errors occurred. Screenshot inspected. An initial role-based QA locator missed a tab due to its accessible-name content and was replaced with a visible-label locator before the passing run. No real HR records were read or written.
- Temporary QA script/screenshot were removed and the preview server stopped. Other concurrent worktree changes were preserved.

### 2026-11-19: Leave request forms adopted the Change Status form UI

- At the user's request, restyled the three Leave request creation flows (Submit Leave Request / Submit Leave Request for Member / Create New Leave) so the form UI follows the Change Status full-page form, with all fields, validation, approver resolution, attachments, mobile step flow and submit handlers unchanged.
- New `frontend/src/features/leave-holidays/leave/components/form/LeaveFormSection.tsx`: shared Change Status section card — `rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-border dark:bg-card`, heading row `mb-5 flex flex-wrap items-center justify-between gap-2` with `text-sm font-bold uppercase tracking-wider text-[#0284c7]`.
- `LeaveFormHeader.tsx`: now the Change Status header bar (`border-b border-border bg-white px-6 py-2.5 sm:px-8`) with `text-base sm:text-lg font-bold` title and the `rounded border border-input bg-muted px-3 py-1.5 text-xs font-medium` Back button.
- `CreateLeaveForm.tsx` and `DirectCreateLeaveForm.tsx`: shell is now `min-h-screen bg-[#f8fafc]` + `mx-auto w-full overflow-hidden border border-border bg-white shadow-xs sm:my-5 sm:max-w-6xl sm:rounded-2xl`, body `space-y-4 px-6 py-4 sm:px-8 sm:py-5`; the two-step mobile flow is preserved.
- `LeaveFormEmployeeSection`, `LeaveFormDatesSection`, `LeaveFormAttachmentSection`, `LeaveFormApproversSection` now render inside `LeaveFormSection`; rows use the Change Status `FieldRow` (imported from `employees-hr/employees/components/change-status/FieldRow`) instead of the old `sm:w-36 sm:text-right text-xs` label rows. Controls are the Change Status `h-[36px] rounded-[6px] text-sm` inputs/selects/textareas; the attachment dropzone uses the dashed `border-slate-300` + `bg-slate-50` style.
- `LeaveEmployeeAutocomplete`, `LeaveDateRangeFields`, `LeaveDeductionPeriodSection`, `LeaveLabourLawSelectors` converted to `FieldRow` + 36px controls; `LeaveEmployeeDetailsCard` restyled to a muted `rounded-lg` summary block with `text-base` name and `text-xs` labels; `LeaveFormTypeBalances` uses a compact `max-w-md` muted strip.
- `LeaveFormActions.tsx` and `LeaveFormMobileActions.tsx` now use the shared `Button` (`size="lg"`, `min-w-[12.5rem] px-6 text-sm font-semibold` + outline Discard) matching Change Status/Exit footers.
- Added `frontend/tests/leave-form-change-status-style.test.mjs` (4 tests) asserting the shell, section card, FieldRow reuse and shared footer buttons.
- Also repaired two concurrent-edit breaks that blocked compilation: a duplicated `handleOpenCancelModal` declaration in `leave/page.tsx` and a dangling `LeaveBalancesTabContent` / `activeTab === "balances"` block in `LeaveHubView.tsx` (the import and tab type had already been removed), plus dropped the now-unused `isSuperAdmin` prop passed to `LeaveHeader`.
- Verification: frontend `npm run type-check`, ESLint on the whole leave feature, and production build passed; new style suite 4/4; full `npm test` 304/308 with the same 4 pre-existing unrelated failures. Installed-Chrome Playwright against `vite preview` opened all three flows and measured the section card (16px radius, 24px padding, 14px/700 uppercase `rgb(2,132,199)` heading), the Change Status header bar/Back button (4px radius, 12px/500) and the 44px `min-w-[12.5rem]` footer buttons; a 420px run confirmed the two-step mobile flow with no horizontal overflow. Temporary specs/config/screenshots and the preview server were removed.

## Outstanding Issues and Blockers

0. **Prisma migration history is unusable**: the remote DB records only 3 applied migrations against 108 tables and carries a stale failed `20260714164352_initial_schema` row, so `prisma migrate deploy` aborts with `P3009`. New migrations must currently be applied via `prisma db execute` + `prisma migrate resolve --applied`. Fix by baselining `_prisma_migrations` before relying on deploy in CI.
1. **SonarLint vs. Server Parity**: Resolve the mismatch between locally visible SonarLint findings and zero server API findings.
2. **Validator / Controller Diagnostics**: Fix the reported validator and controller findings only after obtaining their actual diagnostics.
3. **Scanner Setup**: Rerun a SonarQube analysis after installing or otherwise configuring the project's scanner; do not mark findings closed without server evidence.
4. **Matt Pocock Skills Setup**: Resume the Matt Pocock engineering-skill setup after GitHub CLI (`gh`) is available.
5. **Employee HTTP Test Assertion**: Verify whether the earlier employee HTTP test changes still exist and whether the unrelated `Staff` versus `STAFF` assertion remains.

## Next Agent Checklist

1. Read this memory file and the current user's latest request.
2. Run `git status --short`; inspect current diffs for every target file.
3. Verify historical claims against current source code before editing.
4. Use actual SonarQube or SonarLint messages rather than guessing from file contents.
5. Preserve unrelated changes and avoid broad refactoring unless requested.
6. Run focused checks first, then the relevant full suite when feasible.
7. Report exact test totals, failures, and anything not verified.
8. Update this memory with concrete changes, commands, results, blockers, and next steps after durable work.
