# HRM System Project Memory

## Purpose and User Preferences

- **UI scope correction (2026-11-20):** User clarified the compact card reference and reduced font sizes were intended for mobile, not the HR system. Reverted only the uncommitted HR asset typography/card changes to the existing HEAD styling, including AssetCard, AssetsFilterBar, AssetsTabContent, AssetCategoryCardItem, asset-ui.css and picker scope marker; removed the newly added AssetThumbnail. Preserve implemented assignment/return flow and applied audit constraint fix. No separate mobile project was identified or modified.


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

### 2026-11-20: employee-first asset assignment/return and audit constraint repair

- Implemented screenshot flow in `frontend/src/features/it-assets-tools/it/components/assignments/AssetAssignmentForm.tsx` and `AssetSelectionDialog.tsx`, replacing single-asset modal. Employee search/clear/summary precede duration (Full Day/Half Day/Hourly), start/end/Never and required remark. Picker supports multiple selection, category/site/search filtering, preserved selections across filters, inventory details and remove/re-add. Return loads selected employee's outstanding assets, shows assignment dates/duration/remarks and supports subset returns. Former owners remain returnable. Bulk Return Selected opens this form for one employee.
- Added authenticated `/it/assets/assign-batch` and `/it/assets/return-batch`, shared Zod validator in `backend/modules/it-management/validators/asset-assignment.validator.ts`, and serializable transactional service methods. Validate distinct assets, dates, remarks, duration/end consistency and expected assignment UUID or explicit legacy null. Every asset is authorized; employee eligibility/branch checks apply only to assignment so transfer/soft deletion cannot block offboarding returns. P2034 maps to409; stale legacy and same-employee snapshots reject. Audit metadata persists duration/end/Never; record details and return form display it. Historical edits cannot place start after end. Employee creation now sends full per-asset booking metadata rather than only tags; booking modal validates required data. Reporting adds safe status/supervisor/site and includes non-deleted former employees, with no salary fields. Added en/km messages.
- User's real inventory save failed with PostgreSQL23514: live read-only inspection confirmed lowercase-only `audit_logs_action_check` excluded asset actions. Added, applied with tool approval, and marked applied ONLY migration `backend/prisma/migrations/20261120120000_allow_it_asset_audit_actions/migration.sql`. Preserves seven generic lowercase actions, permits nine titlecase asset lifecycle/correction actions only for module it. No other pending migrations applied. Real PostgreSQL verification inserted all nine actions plus generic created inside an explicitly rolled-back transaction; no verification rows persisted.
- `backend/middleware/error/error.middleware.ts` redacts raw Prisma connector/validation/initialization messages/stacks from UI even in development, retaining full server logs. New HTTP test verifies P2034 conflict and connector redaction. Requesting-code-review agent found offboarding/isolation gaps, confirmed fixes, and reported no remaining important findings. Actual concurrent PostgreSQL lifecycle races were not simulated.
- Verification: IT management HTTP suite140/140; frontend assignment-record/history tests (including schedule reload mapping), backend type-check, focused frontend ESLint and git diff check passed. Final frontend type-check rerun also passed. Mocked Python Playwright `/tmp/hrm-asset-flow-qa.py` passed employee selection, picker filters/search/selection persistence, remove/re-add, remark validation, failed-save retry, duration/end/Never, return subsets/date validation and desktop/mobile containment; no browser errors. Screenshots `/tmp/hrm-asset-flow-assign-desktop.png`, `/tmp/hrm-asset-flow-return-desktop.png`, `/tmp/hrm-asset-flow-mobile.png`, `/tmp/hrm-asset-picker-mobile.png`. Browser tests used mocked APIs; live DB verification only concerned audit constraint. Repository was committed externally as d60ac4eb during verification; this agent did not run git commit.

### 2026-11-20: category card View Details action

- User requested a View Details button in each category card's three-dot menu. Added `onViewCategory` and a View Details entry in `frontend/src/features/it-assets-tools/it/components/categories/tab/AssetCategoryCardItem.tsx`; existing View Assets, Add Asset, Edit and Delete behavior remains. `AssetCategoriesTabContent.tsx` tracks the selected category ID and derives the dialog data from current filtered cards.
- Added `AssetCategoryDetailsModal.tsx`, a read-only dialog using existing asset styles. Shows name/type/status/tag, seller/invoice/single serial, tracking/quantity/request flags, live card counts, optional photo/batch serials and attachment links, plus an empty-attachments state. Explicit false flags override legacy badge fallbacks. Close/Escape returns focus to the category menu trigger. Added Category Details/No attachments en/km strings. No backend/schema or font/card redesign changes.
- Verification passed: frontend type-check; focused ESLint max-warnings0 for three category components and both locale files; git diff check; mocked Playwright `/tmp/hrm-category-details-qa.py` covering saved fields/counts/features/serial list/attachment URLs, empty category, no editable controls or writes, Close/Escape/focus restoration, existing Edit and View Assets, and desktop/mobile containment with no browser errors. Screenshots `/tmp/hrm-category-details-desktop.png` and `/tmp/hrm-category-details-mobile.png`. Initial test selectors were refined for duplicate Close buttons and existing decorative menu icon text; no production change was needed for those test issues. No live category mutations, dependency changes, commit or deployment.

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

### 2026-11-18: automatic checkout identification chip

- Added `frontend/src/features/attendance-scheduling/attendance-logs/components/AutoCheckoutChip.tsx`, rendered beside checkout times by `AttendanceRowPunchCell.tsx` and `AttendanceCardItem.tsx`.
- Shows `Auto Checkout` only when `clock_out` exists and notes contain `Auto checkout at` (case insensitive), covering server, geofence browser, and outside-work automatic checkout notes. Existing attendance statuses are preserved.
- Added English and Khmer `ui.Auto Checkout` catalogue entries in `frontend/src/i18n/local/{en,km}/ui.ts`.
- Focused ESLint for the three affected components, frontend `npm run type-check`, and `git diff --check` passed. No browser visual verification performed.

### 2026-11-18: fresh GPS automatic office checkout

- User requested checkout after the configured cutoff only when fresh GPS confirms the employee is outside; inside or unavailable GPS keeps attendance open. A 19:00 departure after a 17:30 cutoff must record detection time around 19:00.
- `backend/modules/attendance/services/auto-checkout.service.ts` now requires a position for the authenticated employee/record, rejects fixes older than 60 seconds or more than 5 seconds in the future, and uses current server time. Assigned work-location GPS takes precedence over branch GPS. Accuracy must be within the fence radius and the entire uncertainty distance must be outside. Missing company coordinates skip. Existing enabled/cutoff settings, overnight and active approved overtime guards remain. Atomic `updateMany` with `clock_out: null` avoids overwriting completed checkouts; current GPS is stored in checkout coordinates. No-position background/admin calls return zero without closing records.
- `backend/modules/attendance/routes/attendance.routes.ts`: auto-checkout endpoint accepts latitude/longitude/accuracy/timestamp only, scopes employee identity from authentication, and invalidates attendance caches on success. Client-computed checkout times, hours and notes are no longer accepted.
- `frontend/src/components/geofence/geofenceAutoCheckout.ts` obtains uncached GPS and submits it; unavailable GPS returns without an API call. `useGeofenceAttendance.ts` polls every minute while visible, including self-service, retries on visibility restoration, uses company timezone for the date and removes the premature success/local-storage marker. `geofenceScheduleUtils.ts` resolves branch/site/global settings including midnight. Existing outside-work task synchronization remains a separate workflow.
- `frontend/src/features/system-admin-audit/settings/components/AutoCheckoutSection.tsx` now explains fresh GPS and earliest-cutoff behavior; removed the obsolete global manual-trigger button. English/Khmer catalogue strings added to `frontend/src/i18n/local/{en,km}/ui.ts`. Existing Auto Checkout chip detects the retained system note.
- Verification: backend `node --import tsx --test modules/attendance/tests/test-auto-checkout.ts` passed 1 grouped regression test covering cutoff, inside/outside, 19:00 time/hours, missing/stale/future/inaccurate GPS, disabled settings, overtime, overnight, missing fence, completed record, late arrival, and site priority. Frontend `node --test frontend/tests/auto-checkout-gps.test.mjs frontend/tests/attendance-reason-flow.test.mjs` passed 9/9. Backend TypeScript and focused frontend ESLint passed. Frontend TypeScript passed again after the final company-timezone adjustment. `git diff --check` passed. No live device GPS/browser verification.
- Environment limitation: root filesystem is full (ENOSPC), while project drive has free space. Sandbox cannot start and npm logging fails; approved escalated direct Node commands were used. A requesting-code-review subagent could not spawn because its relationship could not be persisted; reviewed the diff directly.

### 2026-11-18: backend-only automatic checkout at 50m / 80m / over 100m

- Latest user scope supersedes the earlier cutoff flow and three supplied diagrams: focus only on auto checkout from 17:00 system time; notify at 50m and 80m, automatically checkout on fresh GPS confirmed beyond 100m, never close within 100m. User explicitly requested reverting frontend work because another team is updating the UI. All frontend edits from this task were restored; final `git diff --name-only -- frontend` was empty. Existing committed frontend chip and GPS behavior are preserved.
- `backend/modules/attendance/services/geofence-flow.ts` validates fresh position (max age60s, future tolerance5s, accuracy0–100m), computes fixed distance bands, and deduplicates reminders per departure. Auto checkout requires `distance - accuracy > 100m` plus a conservative1cm numerical tolerance; exact50/80m alerts allow tiny floating-point tolerance. Returning below50m resets reminders.
- `auto-checkout.service.ts` now exposes `observe(employeeId, userId, position, now)` for these rules and keeps `run` compatibility. Retains enabled settings (site then branch then global), open outside-work, overnight, and active approved overtime exclusions. Uses advisory lock plus PostgreSQL attendance row lock and conditional updateMany to avoid overriding concurrent completed punches. Saves server detection time, worked hours, GPS and `Auto checkout at ... (system; outside 100m zone)` notes recognized by the existing chip. Events create in-app notifications for the authenticated user. No automatic check-in or reason workflow remains in this change.
- `routes/attendance.routes.ts` adds authenticated `POST /attendance/geofence/ping`, shares position validation with existing record-specific auto-checkout endpoint, and invalidates attendance caches only after checkout. `self-attendance.service.ts` only exports its existing `openOutsideWork` helper; manual checkout behavior was restored.
- `backend/prisma/schema.prisma` and migration `20261118100000_attendance_geofence_flow/migration.sql` add backend-only RLS-enabled `attendance_geofence_days` with employee FK, per-employee/date key and JSON dedup state. Migration is NOT applied: configured remote database has many unrelated pending migrations; no broad deployment was attempted and no schema/data writes were performed. Apply this migration before using the new endpoint.
- Frontend team handoff: `backend/docs/auto-checkout-flow.md`. UI must send live GPS every15–30s to `/attendance/geofence/ping` from17:00, display returned alert even if checkedOutCount0, refresh attendance if count1. Existing frontend still gates the legacy endpoint behind its old cutoff and ignores reminder-only alerts, so integration is pending with the UI team. Closed-app server push is not implemented; notifications are persisted in-app and live GPS is required.
- Verification: direct `node modules/attendance/tests/auto-checkout-flow.test.mjs` passed10/10; established `test-auto-checkout.ts` forwards to this suite. Backend type-check, backend build (Prisma generate + production TypeScript), and git diff check passed. requesting-code-review subagent confirmed no remaining backend blocker after exact100m floating-point regression was fixed. No live device or database mutation/concurrency integration test was performed.

### 2026-11-18: configurable auto-checkout alert distances

- User requested missing settings while retaining the instruction to leave frontend work to their team. Automatic checkout now reuses the existing effective site/branch `geofence_radius_m` instead of fixing its boundary at 100m. Start time remains 17:00 system timezone.
- `backend/modules/attendance/services/geofence-flow.ts` defines `auto_checkout_alert_distances`, a JSON string with numeric `first_m` and `second_m`. Company default can be overridden with `bu_auto_checkout_alert_distances_<branch-id>` and `site_auto_checkout_alert_distances_<site-id>` (site > branch > company). Null inherits the next level. Unset settings derive alerts at 50% and 80% of the effective radius, preserving 50m/80m for100m. Invalid or incompatible stored settings skip all automatic actions. Require positive first<second<office radius; settings API also caps second at100000m.
- `auto-checkout.service.ts` loads these settings, computes bands/messages/checkout notes using configured distances, and resets reminder deduplication when a policy fingerprint changes. State fields are now notifiedFirst/notifiedSecond plus policyKey; old JSON remains compatible through a one-time reminder reset.
- `backend/modules/system/settings/validators/system-settings.validator.ts` validates the JSON alert pair for all three key scopes before persistence through existing company-settings PUT. `backend/modules/reference-tools/reference/services/reference-schedule.service.ts` includes non-secret global/branch/site alert keys in work-schedule settings reads. No additional database schema or migration was added; the previously supplied notification-state migration is still required and unapplied.
- Updated `backend/docs/auto-checkout-flow.md` with save/read examples, override rules, defaults and validation. No frontend files changed; UI controls/polling remain a frontend-team integration task.
- Verification: `node modules/attendance/tests/auto-checkout-flow.test.mjs` passed15/15 (original10 plus customradius/defaults, configuredalerts, scopedoverrides/policyreset, invalidruntimepolicy and actualZod settingsvalidation). `npm run type-check` in backend and `git diff --check` passed. Frontend diff remained empty. No live settings or schema writes were made.

### 2026-11-18: distance controls placed in Settings → Notifications

- User explicitly authorized frontend distance controls, then corrected placement to Notifications rather than Auto Check-Out. Added `AttendanceDistanceAlertsSettings.tsx` beneath EventNotificationsMatrix in `NotificationsSettings.tsx`. Restored all provisional edits to AutoCheckoutSection/types; Working Hours remains unchanged. Existing backend configuration from previous entries is retained.
- New Notifications card loads existing company/branch/site distance settings and office radii through `/settings/system`, `/reference/branches`, `/reference/work-locations`. Provides company defaults plus branch/site override pairs, read-only radii, defaults/inheritance guidance and independent Save distance alerts action. Saves only changed JSON pairs; blank pairs save null to inherit. Site > branch > company; inherited distances are validated against each actual site radius as well as branch radius before any write. Load failures disable save; save errors preserve inputs.
- New `autoCheckoutDistances.ts` helper handles parsing, finite/order/radius validation, serialization and effective defaults; reusable `AutoCheckoutDistanceFields.tsx` uses accessible labeled numeric inputs. Added English/Khmer UI strings. No live settings were changed during verification.
- Focused `node tests/notification-distance-settings.test.mjs` passed4/4 (roundtrip/reset, invalid/incomplete pairs, radius-based defaults/override precedence, smaller-site inheritance). Frontend type-check and focused ESLint passed; git diff check passed. requesting-code-review subagent confirmed smaller-site issue fixed and no remaining blocker.
- Native Python Playwright with system Chrome against a temporary component harness on localhost3000 and mocked API responses passed load, companysave/reload, branchsave, sitespecificvalidation/save, dirty-only payloads, nullreset, save/load failure states, no JS errors and390px mobile overflow check. Desktop/mobile screenshots reviewed at `/tmp/hrm-attendance-alerts-{desktop,mobile}.png`. Temporary harness source/HTML removed after testing. Browser script remains `/tmp/hrm-attendance-alerts-ui.py`; it needs the removed harness recreated before rerun. No real notification or settings API mutations occurred.
- Standard frontend build failed because `frontend/node_modules/.vite-temp` is not writable, including outside sandbox. Alternate production build `npm run build -- --configLoader runner --outDir /tmp/hrm-notification-settings-build` passed (3017 modules, 1m2s). It avoids changing ownership/shared frontend build outputs. Existing PostCSS missing-from and large-chunk warnings remain.
- `backend/docs/auto-checkout-flow.md` now identifies Notifications controls as implemented; live geofence polling/alert presentation is still a separate UI-team integration task. Prior state-table migration remains unapplied and no new migration was introduced for these controls.

### 2026-11-19: login API investigation (code changes reverted)

- **Current state:** user requested the previous behavior be restored. Reverted server.ts, redis.service.ts and authLoginService.ts to HEAD; removed redis-connection.ts and the two new regression test files. Attendance features remain unchanged. The fixes and test results below are historical, not current implementation. No account credentials or configuration were changed. Keep the user's preference for minimal changes and code/server-health-only diagnosis.

- User's Vite logs showed ECONNREFUSED127.0.0.1:4000. Frontend3000 was reachable but health proxy returned500; backend4000 refused connections while its root-run tsx process existed. App imports succeeded, and database TCP plus authenticated SELECT1 passed. Optional Redis initialization was awaited before HTTP listen, allowing slow retries to block login availability.
- User explicitly selected **code and server health only**. Automatic review rejected a proposed stored-password-hash comparison; no account/password query succeeded. Do not test credentials, read hashes, reset passwords or clear account lockouts without new explicit authorization. No real login attempts were performed.
- `backend/server.ts` now starts HTTP before optional Redis initialization. New `backend/services/redis-connection.ts` adds a10s connect deadline and disconnects on failure. `backend/services/redis.service.ts` uses this helper, resets isConnecting in finally, marks available on ready rather than connect, and ignores stale-client events.
- `frontend/src/features/auth/api/authLoginService.ts` previously disguised phone API failures as wrong passwords and treated wait/Too-many message text as429. Status is now authoritative:401 remains credentials;429 retains lockout metadata;5xx/network errors show sign-in-service unavailability without consuming local password attempts; other client errors remain unchanged.
- Tests passed: Redis3/3 (`node --import tsx tests/unit/redis-connection.test.ts`); frontend login-service4/4 (`node tests/login-service-errors.test.mjs`), including500waiting/503Too-many message regressions. Backend/frontend type-checks, focused frontend ESLint and git diff check passed. Reviewer found the text-based429 gap; fixed with regression cases. No other blocker found.
- Read-only actual checks through `http://localhost:4000/health/ready` and `http://localhost:3000/health/ready` both returned ready with database and Redis connected. User should refresh/retry. Credential correctness remains unverified by user choice, and existing failed-attempt history is unchanged. No credentials/account data were modified. Provisional edits were reapplied after an interrupted turn rollback; final status confirmed code/test files as local changes.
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

### 2026-11-20: merge staging-ui into feat-auto-checkout

- User requested pulling origin/staging-ui into feat-auto-checkout after Git rejected a pull without a divergence strategy. Used `git pull --no-rebase origin staging-ui` to preserve both branches' commits.
- Resolved the sole conflict in `.agents/skills/memory/memory.md` by retaining both branches' work-log entries. Application changes, including English/Khmer catalogues, merged automatically.
- Verification: four focused frontend test files passed via `node --test` (change-status-contract-info, change-status-modal, change-status-rate-items, employee-header-actions). Frontend type-check could not run because local TypeScript dependencies are absent. No push requested.

### 2026-11-20: Asset lifecycle correctness and shared categories

- User approved implementation after a read-only review found non-persisted returns, unsafe tag assignment, fabricated history/dates, ignored business-unit selection, and browser-only categories. Initial worktree was clean. Changes remain uncommitted.
- `backend/modules/it-management/assets/services/it-asset.service.ts` now performs lifecycle writes and real audit events in the same Prisma transaction. Tag batches reject missing/ambiguous/unavailable tags and roll back entirely. Conditional updates compare branch/employee/status/deleted state; assignment adopts the employee branch for formerly unscoped inventory. Assigned assets must be explicitly returned before transfer/reassignment/deletion. General PUT cannot clear an assignment. Return POST requires `expected_employee_id` and rejects stale ownership.
- New authenticated, branch-checked GET/PUT `/it/assets/categories` persists per-branch config in existing `system_settings` keys `it_asset_categories:<branch UUID>`, with version CAS and conflict responses; Zod validation returns400. New controller: `backend/modules/it-management/assets/controllers/it-asset-categories.controller.ts`. Existing `audit_logs` holds Created/Assigned/Returned/Updated/Maintenance/Status Change/Deleted events and employee/asset snapshots. No schema changes or migrations; no live data writes were performed.
- Reporting includes real event history and shared categories/version. Frontend assignments use persisted assignment IDs, employee snapshots and dates; existing assignments without recorded dates show Unknown, and never-assigned stock does not appear as Returned. Return success follows API success. History no longer generates sample entries. Forms use shared categories, respect selected branch, preserve nullable purchase dates, omit unchanged lifecycle fields on metadata edits, and expose assignment/status controls. Create opens fresh form state; Desktop mapping corrected. Refresh polling no longer unmounts open forms; scope/request/version guards prevent stale response overwrites. Pending category-save guards are per branch. Category tags derive from server rather than stale local settings. Bulk-delete failures retain failed selection and cannot report blanket success.
- Employee asset catalog only offers unassigned inventory; employee creation now displays asset-assignment errors. New categories use shared storage; old browser-only custom-category storage is not automatically imported. Unrelated asset settings (property/tagging presentation) retain their existing browser-local storage behavior.
- Verification: `backend/modules/it-management/tests/it-management.http.test.mjs` passed50/50 via an isolated Jest30/ts-jest29 runner under `/tmp/hrm-asset-test-runner` because installed backend Jest25 and the missing root Jest do not support the repository's ESM tests. Command: `node --experimental-vm-modules /tmp/hrm-asset-test-runner/node_modules/jest/bin/jest.js --config /tmp/hrm-asset-test-runner/jest.asset.config.cjs --runInBand --runTestsByPath backend/modules/it-management/tests/it-management.http.test.mjs`. Tests bind local temporary ports and use the existing in-memory Prisma store; PostgreSQL locking/isolation was not exercised.
- Backend and frontend `npm --prefix <workspace> run type-check`, focused ESLint over IT feature plus employee submission, and `git diff --check` passed. Python Playwright with installed `/usr/bin/google-chrome` against a local Vite server and mocked APIs verified failed/successful returns with expected employee payload, real history actor/events, exclusion of never-assigned stock, nullable dates, metadata-only payloads, selected-branch save payload, custom categories across two fresh browser contexts, and stale-local-tag exclusion; no page errors. Harness `/tmp/hrm-asset-browser.py`, screenshot `/tmp/hrm-asset-qa.png`. No production deployment or real HR records changed.
- requesting-code-review subagent found stale-edit implicit return, cached tag precedence, and required nullable date; all corrected and re-reviewed. It also identified a pending-save/branch-switch display edge; per-branch save guards fixed it. OpenAPI route/query/request registries updated for categories and return endpoints.
- Exact application/test/docs files changed: `backend/docs/openapi-feature-routes.ts`; `backend/docs/openapi-query-parameters.ts`; `backend/docs/openapi-request-schemas.ts`; `backend/modules/employees/services/employee-assets.service.ts`; `backend/modules/it-management/assets/controllers/it-asset.controller.ts`; `backend/modules/it-management/assets/routes/it-asset.routes.ts`; `backend/modules/it-management/assets/services/it-asset.service.ts`; `backend/modules/it-management/reporting/services/it-management-data.service.ts`; `backend/modules/it-management/tests/it-management.http.test.mjs`; `backend/modules/it-management/validators/it-asset.validator.ts`; `frontend/src/features/employees-hr/employees/hooks/useEmployeeFormSubmission.ts`; `frontend/src/features/it-assets-tools/it/components/assignments/AssetAssignmentsTabContent.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/AssetCategoriesTabContent.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/AssetSettingView.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/CreateAssetCategoryModal.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/settings/AssetSettingOverview.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/tab/AssetCategoryHeaderActions.tsx`; `frontend/src/features/it-assets-tools/it/components/categories/tab/useAssetCategories.ts`; `frontend/src/features/it-assets-tools/it/components/categories/types.ts`; `frontend/src/features/it-assets-tools/it/components/history/AssetHistoryTabContent.tsx`; `frontend/src/features/it-assets-tools/it/components/modals/AssetModal.tsx`; `frontend/src/features/it-assets-tools/it/components/modals/AssetModalFormFields.tsx`; `frontend/src/features/it-assets-tools/it/components/modals/ITModalsContainer.tsx`; `frontend/src/features/it-assets-tools/it/constants/assetConstants.ts`; `frontend/src/features/it-assets-tools/it/hooks/useAssetMutations.ts`; `frontend/src/features/it-assets-tools/it/hooks/useITData.ts`; `frontend/src/features/it-assets-tools/it/hooks/useITFilters.ts`; `frontend/src/features/it-assets-tools/it/page.tsx`; `frontend/src/features/it-assets-tools/it/types.ts`; `backend/modules/it-management/assets/controllers/it-asset-categories.controller.ts`.

### 2026-11-20: Compact asset UI and final full-width neutral styling

- User requested minimalist forms, buttons, cards, labels and related asset UI, then supplied a banking dashboard reference. Final explicit correction: asset screens must use the full available content width, remove the gray outer background and colored summary-card fill, and use thin gray card borders. This final preference supersedes the initial green summary/canvas styling; the initial green action accent was later superseded by the main-system theme request below.
- Added `frontend/src/features/it-assets-tools/it/asset-ui.css`, scoped by `[data-asset-ui]` and `[data-asset-dialog]`, plus `components/assets/AssetOverview.tsx` with actual total/assigned/available/maintenance counts. `page.tsx` imports styles, renders overview for categories/inventory, and removes max-width/margin centering for asset tabs only. White cards/table panels use1px gray borders, no shadow, restrained type, compact rows and consistent control sizing. Existing helpdesk/stationery screens retain their own styling.
- Refined components in assets, categories (including tracking/upload/settings), assignments, history and inventory settings: lighter type, quieter badges, aligned cards, compact toolbar controls. The initial compact dialogs used560px maximum with32px desktop controls and36px phone controls; the later standard-size request below supersedes those dimensions. Internal body scrolling and fixed footers remain. `AssetModal.tsx`, `CreateAssetCategoryModal.tsx`, and `InventorySettingsModal.tsx` reuse the existing shared Radix Dialog for focus trapping, Escape and focus restoration. Category Done is a form-associated submit button, so native validation runs. Asset/category fields have associated labels; Business Unit and Site use distinct IDs; category photo upload is keyboard reachable as a labelled button. Removed the AWS S3 implementation label from attachment UI.
- Verification passed: frontend `npm --prefix frontend run type-check`, focused ESLint over `src/features/it-assets-tools/it`, and `git diff --check`. Mocked Python Playwright checks passed at1920px and390px for full-width root (>1700px on desktop), transparent canvas, white summary cards with1px borders,560px dialogs,32/36px controls, focus containment, Escape, footer visibility, internal scrolling and no horizontal overflow or page errors. Existing mocked asset lifecycle browser checks also passed after the dialog migration. QA scripts `/tmp/hrm-asset-design-qa.py` and `/tmp/hrm-asset-browser.py`; screenshots `/tmp/asset-minimal-categories-desktop.png`, `/tmp/asset-minimal-categories-mobile.png`, `/tmp/asset-minimal-category-form-desktop.png`, `/tmp/asset-minimal-inventory-form-desktop.png`, `/tmp/asset-minimal-inventory-form-mobile.png`.
- Focused requesting-code-review review found no blocker; its Site label association and keyboard photo-upload suggestions were fixed. No new dependencies, backend changes, real HR record writes, commit, or deployment for this design task. Prior lifecycle work remains uncommitted and preserved.

### 2026-11-20: Visible Create, Assign and Return actions

- User requested explicit buttons on Assignment and Return. `frontend/src/features/it-assets-tools/it/components/assignments/AssetAssignmentsTabContent.tsx` now has manager-only Create/Assign/Return header actions. Create opens the existing asset registration form; Assign and Return open the compact new `AssetAssignmentModal.tsx`. Available choices require unassigned inventory; return choices require an employee. Assign/Return are disabled when there are no eligible assets, and submission is guarded against duplicates. Failed requests preserve dialog selections; successful API responses refresh data and close the dialog. Return retains the expected employee concurrency guard; row Return action remains.
- `useAssetMutations.ts` adds boolean-returning `handleAssignAsset` and updates `handleReturnAsset` to return success/failure. Final assignment always PUTs the selected asset ID with employee_id/status, fixing a reviewer finding that mutable/reused tags could assign the wrong asset. Backend lifecycle and branch checks remain authoritative. Existing branchless-pool access restrictions on generic PUT remain unchanged. `page.tsx` passes active-branch employees and callbacks and remounts assignment content per branch. `asset-ui.css` gives neutral buttons neutral hover; six new EN/KM strings cover action dialogs, selection, availability and success.
- Verification passed: frontend `npm --prefix frontend run type-check`; focused ESLint for IT feature and both modified locale catalogues, then the final assignment/modal/hook/page files; `git diff --check`. Mocked Python Playwright `/tmp/hrm-assignment-actions-qa.py` verified all three visible buttons, Create dialog, available-only assignment, required employee selection, exact selected-ID PUT payload, assignment and return error recovery/success, disabled unavailable actions, phone layout/no overflow, and no page errors. Screenshot `/tmp/asset-assignment-actions-mobile.png`. No live records written; no backend changes this task. Temporary local Vite server stopped after checks.
- Repository HEAD advanced during this work to `2ba997fb` (`feat: implement IT asset lifecycle correctness, shared categories, and backend-driven history`); this agent ran no commit command. That commit includes the new action UI. At final verification, only the final selected-ID assignment correction was uncommitted before this memory update. Preserve the concurrent commit and final correction.

### 2026-11-20: Standard readable asset sizing supersedes compact dimensions

- User requested wider category cards and larger standard-size labels, buttons and forms, highlighting a narrow card in a six-column desktop grid. Keep the previously requested full-width layout, transparent canvas, white cards, and thin gray borders.
- `frontend/src/features/it-assets-tools/it/asset-ui.css` now uses360px minimum category-card columns (four wider columns at1920px),20px card padding/gaps,16px card titles,14px body/button/control text,13px supporting labels,20px headings and card metric values. Overview values are30px. Buttons/controls are40px desktop and44px phone; dialogs allow640px width,132px label columns and80px textareas. Mobile input text is16px to avoid input zoom; tracking checkboxes stack on phones. The current sizes override the earlier560px/32px/36px compact preference.
- Search wrappers in `components/assets/AssetsFilterBar.tsx`, `components/assignments/AssetAssignmentsTabContent.tsx`, `components/categories/tab/AssetCategoryFilterBar.tsx`, `components/history/AssetHistoryTabContent.tsx`, and `components/settings/AssetInventorySettings.tsx` use `asset-search h-10` so taller fields are not clipped. No logic, schema, or backend changes in this sizing task; prior pending mutation/memory work was preserved.
- Verification passed: focused ESLint for five changed TSX components; `git diff --check`; mocked desktop1920px/mobile390px Playwright checks through `/tmp/hrm-asset-design-qa.py`. Used all eight real standard category definitions copied locally to `/tmp/asset-standard-categories.json` for long-title wrapping checks. Verified card widths>=360px, title16px, buttons40px, dialog<=640px, input40/44px, full-width/neutral thin-border styling, focus trap/Escape, internal scrolling, visible footer, no horizontal overflow, and no page errors. Visually inspected `/tmp/asset-minimal-categories-desktop.png`, which shows four cards per row with readable text. No live records changed. Temporary Vite verification server stopped.

### 2026-11-20: Asset section navigation moved above summary cards

- User marked four positions above the summary cards and requested moving the Asset dropdown destinations there. New `frontend/src/features/it-assets-tools/it/components/navigation/AssetNavigation.tsx` renders direct Category, Asset Inventory, Assignment and Return, and History buttons at the top of the asset page, before titles/summary cards. The row persists across all asset sections, highlights the current section with aria-current=page, treats inventory settings as part of Asset Inventory, wraps on phones, and uses44px phone targets.
- Removed `components/navigation/AssetNavDropdown.tsx` and duplicate dropdown renders/imports from asset filters, category content, assignments and history. Removed their obsolete onSelectTab props/types and moved the callback ownership to `page.tsx`. Existing category settings sub-navigation, summaries, permissions and Create/Assign/Return flows remain. Updated `tests/frontend/task14-it-assets-tools-migration.spec.ts` to click the direct navigation button instead of opening the old dropdown.
- Verification passed: frontend `npm --prefix frontend run type-check`; focused ESLint over `src/features/it-assets-tools/it`; `git diff --check`; mocked Playwright `/tmp/hrm-asset-top-nav-qa.py` verified four direct buttons above metrics, all destinations and active states, old dropdown removal, mobile wrapping/44px targets, preserved Create/Assign/Return actions, and no overflow or page errors. Screenshots `/tmp/asset-top-navigation-desktop.png` and `/tmp/asset-top-navigation-mobile.png`. The updated repository TS Playwright test assertion was not separately run; equivalent navigation was exercised by the Python browser harness. No live data or backend changes; temporary Vite server stopped.
- HEAD advanced during work to `2669793e` (`refactor: replace asset navigation dropdown with dedicated navigation component`); this agent issued no commit command. That concurrent commit includes the navigation change. Preserve it; the final JSX whitespace cleanup and this memory entry remain local modifications.

### 2026-11-20: Asset colors inherit the main system theme

- User highlighted the green Category button and requested the main system color. Removed the local palette override block from `frontend/src/features/it-assets-tools/it/asset-ui.css`. Asset buttons, navigation, tabs, focus states and portalled dialogs now inherit the shared `frontend/src/index.css` theme tokens, including --primary/--primary-foreground/--ring/--accent, instead of imposing teal. This supersedes the earlier reference-image green accent preference. Full-width layout, standard sizes and neutral card borders remain.
- Verification: PostCSS parsed the stylesheet and confirmed no local definitions of the shared color tokens remain; `git diff --check` passed. No browser rerun or type check for this CSS-only palette removal; prior functional verification remains historical evidence. No backend, dependencies or live-data changes.

### 2026-11-20: Asset inventory row action menu

- User requested a menu with Edit/Delete at the right end of each inventory row. `frontend/src/features/it-assets-tools/it/components/assets/AssetsTableView.tsx` replaces hover-only name-cell buttons with a visible three-dot button in a final manager-only column. Uses the existing portalled Radix dropdown, accessible per-asset Actions label, keyboard focus ring, Edit callback, destructive Delete callback, and permission-dependent empty-state colspan. Existing edit form and recycle-bin confirmation remain in use.
- Browser verification uncovered `frontend/src/lib/assistiveTouchChat.ts` treating small fixed Radix popper wrappers as a floating chat launcher and moving menus outside the viewport. Excluded `[data-radix-popper-content-wrapper]` and its descendants from widget detection so Radix retains positioning.
- Verification: frontend type-check passed after both changes; focused ESLint passed for both changed files; `git diff --check` passed. Python Playwright with mocked API data passed edit-form prefilling, keyboard opening, deletion confirmation cancellation, Escape close, mobile menu viewport containment, and no page errors. Temporary QA script `/tmp/hrm-asset-menu-check.py`; screenshots `/tmp/hrm-asset-menu-desktop.png` and `/tmp/hrm-asset-menu-mobile.png`. No real inventory data changed, no new dependencies, no commit.

### 2026-11-20: Dynamic asset Condition and Site options

- User highlighted Condition and Site in Create Asset Inventory and requested saved dynamic data instead of static choices. `components/modals/AssetModal.tsx` now uses new `hooks/useAssetFormOptions.ts` under `frontend/src/features/it-assets-tools/it/`. It fetches active conditions from `/it/assets/conditions?branchId=...` and actual sites from `/reference/work-locations?branchId=...` on open, business-unit changes and refresh. Request generations discard late responses and hide old-branch options immediately; errors clear options and disable Save with Retry. Empty lists show guidance. `AssetModalFormFields.tsx` removes static condition options and synthetic Main Office fallback, clears condition/site when the BU changes, and preserves historical values from the edited database asset as disabled options.
- `constants/assetConstants.ts` removes `ASSET_CONDITIONS` and clears the default condition; `hooks/useAssetMutations.ts` no longer substitutes New for missing conditions. `components/assets/AssetFilterDropdown.tsx`, `AssetsFilterBar.tsx`, and `page.tsx` derive filter choices from actual loaded asset conditions.
- Condition persistence uses existing `system_settings` JSON at `it_asset_conditions:<branch UUID>`; new `backend/modules/it-management/assets/controllers/it-asset-conditions.controller.ts` and route additions provide authenticated GET/PUT, asset-management/branch authorization, input validation, unique names/IDs, optimistic versions and compare-and-swap writes. No schema migration or automatic static seeding. OpenAPI feature-route, query-parameter and request-schema maps document both endpoints.
- `components/settings/useInventorySettings.ts` now loads/saves condition settings through the API and uses actual work_locations CRUD for Locations, mapping remark to description. `AssetInventorySettings.tsx` and `InventorySettingsModal.tsx` show loading/error/retry and prevent duplicate/pending saves. Review caught the existing work-location endpoints requiring the separate branches module; UI and hook now gate all location writes with can('branches') plus existing IT canManage, while conditions retain IT management access.
- Verification: IT management HTTP suite passed92/92 with mocked Prisma, including empty configuration, condition persistence/edit/delete, duplicate names, invalid values, stale saves, foreign branches, unauthenticated callers and employee denial. Initial sandbox attempt could not bind test ports; rerun outside sandbox passed. Backend type-check passed after OpenAPI edits; focused frontend ESLint passed with max-warnings0; frontend type-check passed after the final permission guard. `git diff --check` passed. Python Playwright `/tmp/hrm-dynamic-asset-options.py` passed server-only condition/site choices, inactive exclusion, refresh, BU isolation, delayed old responses, empty lists/required validation, mocked condition/location persistence, historical edit values, error/retry, desktop and mobile containment. `/tmp/hrm-asset-options-permissions.py` passed IT-only role view/manage-condition access with hidden site mutations. Screenshots `/tmp/hrm-asset-options-desktop.png`, `/tmp/hrm-asset-options-mobile.png`, `/tmp/hrm-asset-options-empty.png`. Review confirmed no remaining important issue after the permission fix. No live record writes, dependency changes, commit or deployment.
- Existing installations without saved conditions should configure choices under Asset Inventory > Setting > Condition; no built-in options are injected. Sites use real business-unit work locations and site changes require business unit management access.

### 2026-11-20: Category menu Setting and persisted Category Types

- User supplied references for Category > Setting > Category Types, with Add Category Type, search, status filter and row View/Edit/Delete/Disable. Added new `frontend/src/features/it-assets-tools/it/components/categories/settings/CategoryTypesSettings.tsx`, `CategoryTypeModal.tsx`, and `useAssetCategoryTypes.ts`. Rows contain number/name/remark/status and portalled Radix action menus; active/inactive types support Enable/Disable, Delete confirms, View is read-only, errors preserve the modal, and Back returns to category cards. Saves are manager-only, branch-scoped and protected against duplicate requests and stale branch responses.
- `categories/tab/AssetCategoryHeaderActions.tsx` now uses the shared accessible Radix dropdown and includes Setting alongside existing Create Category/Register Asset. `AssetCategoriesTabContent.tsx` opens the type settings screen and refreshes saved types before both category Create and Edit (the latter was added after review found stale cached choices). `CreateAssetCategoryModal.tsx`, `modal/CategoryFormBasicFields.tsx`, and `categories/types.ts` remove the static CATEGORY_TYPES/Other custom-input flow and default Electronic Hardware selection. Active saved types populate new category forms; historical subType values on existing categories remain as disabled selected options. Type edits/deletions do not rewrite historical category records.
- Backend new `backend/modules/it-management/assets/controllers/it-asset-category-types.controller.ts` and GET/PUT routes at `/it/assets/category-types` persist `{version,types:[{id,name,remark,status}]}` to `system_settings` key `it_asset_category_types:<branch UUID>`. Reuses asset-management access/branch scope, bounded/trimmed/unique input validation, optimistic versions and atomic compare-and-swap writes. Empty configuration returns an empty list; no hardcoded type seeding or schema migration. Feature-route, query-parameter and request-schema OpenAPI maps updated.
- Verification passed: backend IT management HTTP suite102/102 including type persistence/rename/delete, invalid and duplicate inputs, stale version conflicts, foreign branches, auth and employee write denial; frontend/backend type checks; focused ESLint with max-warnings0; git diff check. Review found only the edit-open refresh issue, which was fixed. Python Playwright `/tmp/hrm-category-types-qa.py` with mocked APIs passed Setting navigation, empty state, Add/View/Edit/Delete, cancelled deletion, Enable/Disable, search/status filters, active dynamic type choices and category create payload, persistence across reload, save failure, mobile dialog containment and historical category edits. Screenshots `/tmp/hrm-category-types-desktop.png` and `/tmp/hrm-category-types-mobile.png`.
- Mobile visual inspection found an absolutely positioned sr-only Actions heading escaping the table and making a hidden ancestor scroll101px sideways after dialog focus restoration. Anchored the heading to its th, positioned/clipped the panel, and bounded the internal scroll wrapper. Rerun passed the full browser lifecycle with390px viewport,390px document/content widths,0px ancestor horizontal scroll and0px content x offset. No live data writes, dependencies, commit or deployment. Earlier dynamic-condition/site work remains uncommitted and preserved.

### 2026-11-20: Assignment/Return reference screens and record actions

- User supplied references for separate Asset Assignment and Return tables plus employee/item return details and View/Edit/Delete menus. Rebuilt `frontend/src/features/it-assets-tools/it/components/assignments/AssetAssignmentsTabContent.tsx` with keyboard-accessible tabs, employee/code/date/item-count/remark/status columns, row selections, bulk return/delete, JSON export, search, sorting, actual date-range/status/employee filters and portalled row/action menus. Item count is1 per underlying asset lifecycle event; there is no fabricated grouping into multi-asset batch records. Retained asset creation and assignment/return workflows through the header menu.
- New `assignmentRecords.ts` folds actual Assigned/Returned audit events plus appended corrections using explicit previous_revision chains, handling tied timestamps and out-of-order input. Original return facts continue marking assignments Full Return even if the return display record is deleted. Real currently assigned assets without history remain visible with unknown dates and View/Return only; record editing/deletion is unavailable without persisted source history. Reassignment cycles use assignment_id rather than employee-only matching. New `AssignmentRecordDetail.tsx` shows employee/code/department/designation/employment/contract/site/join date, record date/remark and actual asset details; `AssignmentRecordEditModal.tsx` edits only effective date/remark.
- Extended `AssetAssignmentModal.tsx` with effective date/remark and targeted asset prefilling. `hooks/useAssetMutations.ts`, `types.ts`, and `page.tsx` wire new assignment/record APIs, revision-aware edits/deletes, and expected assignment-cycle ID on returns. Bulk returns send the browser's local date. `components/history/AssetHistoryTabContent.tsx` derives action filters from saved events, including record corrections/deletions. No salary data is requested/copied into the new profile snapshots.
- Backend new `assets/controllers/it-asset-record.controller.ts` and `assets/services/asset-record-state.ts` under `backend/modules/it-management/` preserve original audit evidence and append Record Updated/Record Deleted entries with entity_type it_asset_record, source record ID and previous_revision. PUT/DELETE `/it/assets/records/:recordId` enforce asset-management/branch access, expected revision, date chronology and serializable record transactions; active assignment deletion requires a matching actual Returned fact. Source events and physical asset state remain intact. POST `/it/assets/assign` supports effective date/remark. Existing return POST supports optional expected_assignment_id/date/remark. Asset lifecycle service snapshots safe employee/asset fields, links returns to the single open cycle, validates effective return dates even when omitted, and checks corrected dates. Multiple ambiguous open cycles are rejected rather than guessed. Management report includes safe employee profile fields and correction events; OpenAPI feature/request maps document new contracts. No schema migration.
- Verification: IT management mocked HTTP suite120/120 passed, including edit/delete audit preservation, branch/employee authorization, revision conflict, tied timestamps, date correction chronology, same-employee stale return and current-cycle success, and future-assignment/default-return rejection. Backend type-check passed; final frontend type-check passed; focused frontend ESLint and git diff check passed. Direct `node frontend/tests/asset-assignment-records.test.mjs` passed4/4 business-model tests for revision/snapshot integrity, hidden-return completion state, same-employee cycles and honest legacy records. Existing shared test-store findFirst ignores ordering, so production open-cycle lookup was made independent of timestamp ordering instead of weakening assertions.
- Python Playwright `/tmp/hrm-assignment-return-qa.py` with mocked APIs passed both tabs/keyboard, search/status/date filters, detail/profile rendering, edit/conflict retention, confirmed/cancelled soft deletion and original-event retention, date/remark assignment and targeted return, bulk return, legacy edit/delete safeguards, JSON download, desktop/mobile containment. Final run passed with Asia/Phnom_Penh browser timezone and verified the bulk local-date payload. Screenshots `/tmp/hrm-assignment-list-desktop.png`, `/tmp/hrm-return-list-desktop.png`, `/tmp/hrm-return-detail-desktop.png`, `/tmp/hrm-assignment-list-mobile.png`, `/tmp/hrm-assignment-detail-mobile.png`. Review found a missing default return-date chronology check; fixed and regression-tested, then review confirmed no remaining important issue. No real inventory writes, new dependencies, commit or deployment.

### 2026-11-20: Asset History reference layout and immutable snapshot details

- User supplied Asset History references with History Date/activity, Category/type, Name, Condition/site, Remark, search selector Asset Name/Category/Tag/Serial Number, export/date range/filter and a row menu. Rebuilt `frontend/src/features/it-assets-tools/it/components/history/AssetHistoryTabContent.tsx` and added `AssetHistoryToolbar.tsx`, `AssetHistoryDetail.tsx`, and `assetHistoryRows.ts`. Search is field-specific and submitted with the search button or Enter; clear input resets it. Date range, dynamic activity/category/condition/site filters, sortable columns, filtered JSON export and meaningful read-only View action replace the reference's empty menu. Full remarks, tag, serial, employee, actor, recorded timestamp and effective date are available in the read-only dialog. History is branch-keyed through `page.tsx` and uses actual history/assets/categories props.
- Original audit rows remain visible and unchanged, including soft-deleted assignment/return display records. Record correction/deletion rows resolve asset identity and prior effective context through record_id/previous_revision ancestry, while their History Date uses the actual audit timestamp rather than a corrected effective date. Snapshot nulls remain unknown; only legacy events missing a field use actual current asset/category references. Removed assets retain their captured names, tags, serials, category, type, condition and site. No invented schedule end/full-day fields or static history records.
- `backend/modules/it-management/assets/services/it-asset.service.ts` now snapshots serial_number and saved branch category subType (asset_category_type) into lifecycle events; `frontend/.../it/types.ts` describes both. Existing lifecycle HTTP test now asserts saved serial/category/type values. No new API, permissions or schema migration for this task.
- Verification: IT management mocked HTTP suite120/120 passed with new snapshot assertions; backend type-check and focused frontend ESLint passed; final frontend type-check passed after ancestry/effective-date additions; git diff check passed. Direct `node frontend/tests/asset-history-rows.test.mjs` passed4/4 for immutable snapshots after current-asset changes/removal, correction identity and original audit preservation, deleted-record revision ancestry, explicit unknowns versus legacy reference fallback.
- Python Playwright `/tmp/hrm-asset-history-qa.py` passed reference columns, all4 search fields, old serials despite current asset changes, removed inventory assets, dynamic activity/condition and date filtering, sorting, View-only menu, full untruncated remarks, filtered JSON payload (including separate effective date), desktop/mobile dialog/keyboard behavior and390px page containment. It uses mocked APIs, blocks unrelated external resources, and verifies no mutations. Screenshots `/tmp/hrm-asset-history-desktop.png`, `/tmp/hrm-asset-history-mobile.png`, `/tmp/hrm-asset-history-details-desktop.png`, `/tmp/hrm-asset-history-details-mobile.png`. Requesting-code-review found no important issues in the initial history implementation or the final revision-ancestry follow-up. Earlier assignment/return work remains preserved. No live data writes, dependencies, commit or deployment.

### 2026-11-20: Inventory delete confirmation card

- User requested replacing the native browser inventory deletion prompt with a popup card. New `frontend/src/features/it-assets-tools/it/components/modals/DeleteAssetsDialog.tsx` uses shared Radix Dialog with alertdialog semantics, title/description, destructive icon, asset name/tag list, Cancel default focus and red Delete button. Shared for inventory table/cards and bulk selection. Pending state disables controls/dismissal and prevents duplicate requests; failed items remain for retry, successful ones are removed from selection, and unmount stops subsequent bulk requests.
- `page.tsx` queues single/bulk deletion targets keyed by branch, clears stale target and selection on branch switch, and renders the confirmation card. `hooks/useAssetMutations.ts` removes native confirm from the actual deletion handler and adds the shared mutation pending guard. Other category/type/assignment confirmations remain as before; this task concerns inventory deletion only. Backend recycle-bin behavior unchanged.
- Verification passed: frontend type-check; focused ESLint max-warnings0; git diff check; focused review found no important issue. Mocked Python Playwright `/tmp/hrm-delete-dialog-qa.py` verified no native prompt, Cancel focus and no mutation on Cancel/Escape, focus containment, error retention, disabled pending controls/Escape guard, successful deletion, bulk partial failure with failed-only retry and no duplicate successful delete, desktop/mobile containment. Screenshots `/tmp/hrm-delete-confirm-desktop.png` and `/tmp/hrm-delete-confirm-mobile.png`. No live asset writes or new dependencies, commit or deployment.

### 2026-11-21: Working Outside View opens as a full page like View Mission Detail

- User asked that clicking View on a Working Outside row open a page like View Mission Detail instead of the popup. `frontend/src/features/working-outside/page.tsx` now renders `OutsideWorkDetailView` in place of the list when a record is selected (Back returns to the list; CheckInOutModal and media lightbox still work). `OutsideWorkDetailModal.tsx` is no longer used but was left in place (it holds earlier uncommitted edits).
- `OutsideWorkDetailView.tsx` rewritten: shared `ViewMissionHeader` (now accepts optional `title` and `actions`; mission page unchanged) with title "View Working Outside Detail", Check Out action while checked in, Back; EMPLOYEE INFO; WORKING OUTSIDE INFO label/value list (Work Type, Date, check-in/out time, Total Duration, check-in/out location, Detail, Requested on, colored Status badge); LOCATION INFO (existing map card); ATTACHMENT INFO (existing media card). Removed overview/time cards from this view as redundant.
- `OutsideWorkEmployeeCard.tsx` restyled to the mission Employee Info three-column layout, keeping its data mapping (no salary/rate shown — rate is not in the working-outside employee select). Status badge uses employee status; employment type `_` shown as `-`.
- Added en/km keys `View Working Outside Detail`, `WORKING OUTSIDE INFO`.
- Verification: frontend tsc and focused ESLint exit 0; git diff --check clean. New mocked Playwright `.tmp/working-outside-page-view.spec.ts` (added to `.tmp/playwright-working-outside-config.ts`) passed: no dialog, page headings/fields visible, 390px no horizontal overflow, Back returns to list, no page errors. Screenshots `.tmp/working-outside-page-desktop.png`, `.tmp/working-outside-page-mobile.png`. The older `.tmp/working-outside-detail.spec.ts` targets the removed popup and will now fail. No commit.
- Follow-up (same day): Missions row delete (`missions/hooks/useMissionsData.ts`) and Working Outside delete (`working-outside/hooks/useWorkingOutsideData.ts`) now call shared `confirmAction` with the Change Status options: title "Delete this record?", Delete label, danger tone, `placement: 'right'` (right-side slide-in card). Added en/km key `Delete this record?`. Mission void and mission-type delete left unchanged. Fixed pre-existing bug in `OutsideWorkTableRow.tsx`: the portaled action menu's clicks bubbled through React to the row's `onClick`, so Delete/Check Out also opened the detail; menu container now stops propagation. Playwright spec gained a delete-confirmation test (right card visible, detail not opened, Cancel closes); 2/2 pass, tsc/ESLint exit 0. Screenshot `.tmp/working-outside-delete-confirm.png`.
- Follow-up: shared `missions/components/view-detail/ViewMissionHeader.tsx` (used by both View Mission Detail and View Working Outside Detail) now matches View Employee Change Status Detail: `text-xl sm:text-2xl` heading and shared `Button variant="outline"` + `AppIcon ri-arrow-left-line` Back. Working Outside Check Out header action uses the shared default `Button`. `shared/components/ui/app-icon.tsx` had no `ri-arrow-left-line` mapping, so every AppIcon Back arrow (including Change Status) fell back to the grid icon; added Fluent `arrow_left_20_regular` for it and `sign_out_20_regular` for `ri-logout-circle-r-line`. Spec Back selector now `getByRole("button", { name: "Back", exact: true })`; 2/2 pass, tsc/ESLint exit 0.

### 2026-11-21: Create Mission form restyled like Create Change Status (UI only)

- User asked for Create Mission to use the Create Change Status form format, UI only. `missions/pages/CreateMissionPage.tsx` now always uses the full-screen right-of-sidebar portal panel (previously only for Working Outside): bold header + muted Back (`ri-arrow-left-s-line`), scrollable form, footer with shared `Button` size lg primary (save icon, existing Submit Mission / Submit Request / Create Working Outside labels) then outline Discard (was Cancel for missions). No hook/submit/validation changes.
- New `missions/components/create-mission/createFormStyles.ts` re-exports Change Status `FieldRow` and tokens SECTION_CARD (rounded-2xl card), SECTION_TITLE (text-sm blue uppercase), INPUT/TEXTAREA (36px, rounded-[6px], blue focus ring). Employee, Basic Info, Other Employees, Approver and Attachment sections each render as a card with FieldRow label rows (sm:w-52 bold left labels); date pickers get the INPUT class like Change Status contract dates; attachment drop zone uses Change Status compact "Drop file here or Browse". `isWorkingOutside` prop of employee/other-employees sections now only affects text.
- Verification: tsc and ESLint (src/features/missions) exit 0. Mocked Playwright `.tmp/create-mission-form.spec.ts` (added to config testMatch) passed: panel/sections/Discard visible, 390px no overflow, no page errors, Add Employees popup opens above panel (its backdrop covers only the panel). Screenshots `.tmp/create-mission-desktop.png`, `-desktop-bottom.png`, `-mobile.png`, `.tmp/create-mission-add-employees.png`. No commit.

### 2026-11-21: Mobile self-service home restyled to HRSystem mobile app reference (mobile only)

- User supplied a phone screenshot of the reference app (blue hero, date/week card, quick-action grid, navy icon-only bottom bar) and asked for mobile to match. Scope kept to < md (768px); desktop verified unchanged.
- `self-service/components/MobileAttendanceHeader.tsx` rewritten as full-bleed hero (`-mx-4 -mt-4`, rounded-b-[28px], `#0B2358` + previously unused `/presence-banner-bg.png`, `/logo-mark.png` + "HRSystem"), white card with status ("Not checked in yet" / "Checked in at HH:MM:SS" / "Checked out at") and cyan Check In / Check Out button; same props, handlers, reason-form submit and busy states. `MobileWeeklyStatusCard.tsx` restyled: big ordinal date + weekday + month/year + chevron (opens attendance tab), single-letter Mon–Fri circles (weekend days only when they have a record), same status logic. New `MobileQuickActions.tsx` 3-col grid to existing routes, permission-filtered via `can()`: Ask Leave `/leave`, Attendance `/self-service?tab=attendance`, Announcement `/announcements`, Booking Room `/meeting-rooms`, Training `/training`, Assignments `/missions`. `pages/page.tsx` hides the "Employee Self-Service" title on the mobile presence home only.
- `components/layout/TopBar.tsx`: mobile-only brand link (logo + HRSystem) on the left and `ThemeToggle`; controls wrapper class `topbar-controls`. Header height kept at 80px because full-screen panels (create forms, search popover) hard-code `top: 5rem`.
- `styles/mobile-navigation.css` appended: < 768px plain (borderless) search/bell icons and 36px rounded-square avatar; bottom bar navy gradient, icon-only (labels `display:none`, names stay via aria-label), active item lighter pill.
- en/km keys added: Not checked in yet, Tap Check In to start, Checked out at, HRSystem.
- Verification: tsc + ESLint exit 0. `.tmp/mobile-home.spec.ts` (390px, mocked self-service data incl. today clock-in 07:57:40; waits up to 90s for Vite's first lazy compile) and desktop check pass; all 6 specs across mobile/create-mission/working-outside pass. Screenshots `.tmp/mobile-home.png`, `.tmp/desktop-home.png`. Not done: profile chevron next to avatar, dark-mode screenshot. No commit.
- Follow-up: `self-service/components/attendance/AttendanceToast.tsx` (check-in/out success + error toast) moved from mobile bottom (`bottom-20`, overlapping quick actions/bottom nav) and desktop `top-5` (overlapping header icons) to top-right on all sizes just below the 80px top bar (`top: calc(5rem + safe-area + 0.75rem)`, `right-3.5 sm:right-5`, `w-[calc(100%-1.75rem)] max-w-sm`, `animate-in fade-in slide-in-from-right-8`). Playwright toast tests (mobile 390 + desktop 1280) assert y in 80–140px and right-edge alignment; 2/2 pass. They captured the error variant because the mock branch has no GPS; same element/positioning as success. Screenshots `.tmp/checkin-toast-mobile.png`, `.tmp/checkin-toast-desktop.png`.

## Outstanding Issues and Blockers

### 2026-11-18: shift-based checkout and removal of the old settings tab

- User explicitly approved moving auto-checkout enable/disable controls into Notifications and removing the old Auto Check-Out settings tab/cutoff UI. Deleted `frontend/src/features/system-admin-audit/settings/components/AutoCheckoutSection.tsx`, removed its navigation entry in constants.ts and import/render in page.tsx. Working Hours components were left to the user's UI team.
- `backend/modules/attendance/services/auto-checkout.service.ts` now resolves automatic checkout from the employee's daily shift end rather than fixed17:00. Fetches all non-deleted same-day assignments, aggregates earliest start/latest end (preventing lunch-time checkout for morning+afternoon assignments), protects any overnight/cross-midnight assignment, then uses template windows/office hours fallback when there are no assignments. Uses the aggregated context for timing and early-leave calculations; shift end is part of the dedup policy fingerprint. Existing approved overtime/enabled/location guards remain. Removed AUTO_CHECKOUT_START_MINUTE from geofence-flow.ts; legacy cutoff keys are ignored.
- `AttendanceDistanceAlertsSettings.tsx` in Notifications now includes company enabled checkbox plus branch/site inherit/enabled/disabled selectors. Reads existing global/branch/site auto_checkout_enabled keys, saves only changed values alongside distance JSON, and skips effective-radius checks for disabled scopes while retaining structural validation. Clear company-default/override priority guidance included, with updated en/km strings and Save attendance settings action.
- `frontend/src/components/geofence/useGeofenceAttendance.ts` removes client cutoff/branch-end gating and obsolete shift-end reminder. Every30s while visible and an office attendance record is open, fresh GPS is submitted and the server decides actual daily-shift eligibility. Existing morning/perimeter tracking behavior and non-working-day watch eligibility retained. `geofenceAutoCheckout.ts` now returns server warning alerts even with checkedOutCount0. Removed unused browser cutoff resolver/shift-end functions from geofenceScheduleUtils.ts; retained time formatter fallback.
- Verification: backend `node modules/attendance/tests/auto-checkout-flow.test.mjs` passed22/22, including16/18/19h ends, noon morning shift, split template, assigned-over-template priority, office fallback despite obsolete22h cutoff, scoped enabled precedence, both daily-assignment selection orders, and overnight mixed assignments. Frontend GPS test passed1/1; frontend and backend type-checks plus focused ESLint and git diff check passed. Browser tests with mocked APIs verified company disable/reload, branch enable, site disable and reset-to-inherit payloads, existing distance validation/persistence/failures and mobile containment. No live settings writes or schema deployment.
- requesting-code-review subagent identified the multiassignment issue, then confirmed the aggregation fix with no remaining blocker. `backend/docs/auto-checkout-flow.md` updated to reflect implemented browser polling and settings controls. Temporary UI harness files removed. Alternate frontend production build is running using `--configLoader runner --outDir /tmp/hrm-notification-settings-build` because the shared Vite temp cache remains unwritable.

- Apply only `20261118100000_attendance_geofence_flow` after reviewing shared-database migration history; coordinate frontend polling/alerts through the handoff document. Do not run all pending migrations blindly.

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
