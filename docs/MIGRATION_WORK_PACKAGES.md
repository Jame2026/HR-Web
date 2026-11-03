# Supabase → Express: 10 work packages

Updated 2026-10-30. **930 client Supabase calls remain** (from 1,196). Each package owns whole folders, so any agent can take one without editing another package's files. This replaces the two-lane split in `MIGRATION_WORK_SPLIT.md`; the rules, access decision and progress notes there still apply.

## Status board

Claim a package before starting: change its row to `claimed: <agent name>` in a commit that touches only this file. Mark it `done: <commit hashes>` when finished.

| # | Package | Calls | Status |
|---|---|---|---|
| 1 | Recruitment: candidates and pipeline | ~78 | claimed: Codex |
| 2 | Recruitment: hiring requests, interviews, approvals, offers, contracts | ~79 | claimed: Codex |
| 3 | Organization setup | 98 | claimed: Codex (Unity, branch directory and work sites migrated; commit checks blocked, see `codex_work.md`) |
| 4 | System admin: settings, users and roles, recycle bin, audit, notifications | 91 | claimed: Claude |
| 5 | Employees and profiles | 94 | claimed: Codex (from Claude; partly done 7c2c13ff, 3d150c63, 63680457) |
| 6 | Onboarding and offboarding | 95 | claimed: Claude (server done 1cab817b; client in progress) |
| 7 | Movements, exits, employee relations | 118 | claimed: Claude |
| 8 | Payroll, finance, benefits, self-service | 83 | claimed: Claude |
| 9 | Operations, plus the rest of time & attendance | 108 | claimed: Codex |
| 10 | Shared code, announcements, reports, analytics, login calls | ~88 | claimed: Codex |
| — | File storage (Step 4) | — | in progress (Codex) |

**Assignment (2026-10-30, revised):** Codex owns packages 1, 2, 3, **5**, 9 and 10 plus file storage. Claude owns packages 4, 6, 7 and 8.

## Rules every package follows

1. **Branch:** work on `docker-compose`. Commit with explicit paths (`git commit -m "..." -- <files>`), because other agents share the checkout and may have files staged.
2. **Access rule:** module + branch, the owner's decision.
   - Use `server/middleware/guards/module-access.middleware.ts`: `requireModuleAccess(req, '<module>')`, `getModuleAccess`, `assertRecordAccess`, `employeeScopeWhere`.
   - Module keys are listed in `client/src/features/system-admin/admin/modulesConfig.ts`.
   - Supabase RLS on most tables allows every user; **do not copy that**.
3. **Server code:**
   - Add a new `server/routes/<area>.routes.ts` per package.
   - If you mount it inside a router that already authenticates, do **not** call `router.use(authenticate)` again.
   - Use strict zod schemas (no request body spread into Prisma), soft deletes where the table has `deleted_at`, and server-side `audit_logs`.
   - Convert dates and times: Postgres `date`/`time` columns go out as `YYYY-MM-DD` / `HH:MM:SS`, the format Supabase returned.
4. **Employee data:** use `GET /employees/directory` and `GET /employees/:id` (client helper `fetchEmployeeById`). The server already hides salary, ID, bank and similar fields from callers without `employees` access. Never select employee rows directly in a new endpoint without `projectEmployee`.
5. **Never** put `cacheResponse` on a route whose response depends on the caller. Its cache key is branch + URL, not user.
6. **Realtime:** replace `supabase.channel` subscriptions with polling (30–60 s, only while the tab is visible). Their `removeChannel` calls go with them.
7. **Shared files**, which every package edits: `server/routes/index.ts`, `server/docs/openapi-routes.ts`, `server/tests/unit/openapi-coverage.test.ts`, this doc and `MIGRATION_WORK_SPLIT.md`.
   - Make small, append-only edits.
   - Re-read the file right before editing.
8. **Before each commit:**
   - **Server:** `cd server && npx tsc --noEmit` passes with 0 errors, and `npx tsx --test tests/unit/*.test.ts` passes.
   - **Client:** no new errors beyond the 7 existing ones from `tsc --noEmit -p tsconfig.app.json`, and eslint passes on the changed files with `--max-warnings 0`.
   - **Smoke test:** write a `server/scripts/smoke-<area>.ts`. Copy `smoke-leave-requests.ts` for stub tables, or `smoke-employee-directory.ts` when Prisma selects every column (it needs the full-schema scratch DB). Run it against a scratch database and drop the database afterwards.
9. **Report behaviour changes** in the commit message: who loses access, and what is now refused.

If `tsc` crashes with a stack overflow, or reports `Property 'x' does not exist on type 'TransactionClient'`, the local Prisma install is broken; it is not a code error (see `MIGRATION_WORK_SPLIT.md`).

---

## 1. Recruitment: candidates and pipeline (~78 calls)

- **Folders:**
  - `client/src/features/talent-recruitment/hire/`: `components/`, `page.tsx`, `utils/`, `hooks/candidate-detail/`
  - The hooks `candidateSaveActions.ts`, `candidateOnboardingActions.ts`, `useCandidateMutations.ts`, `useHireActions.ts`, `useHireData.ts`, `useJobMutations.ts`, `useJobDescriptionHeader.ts`
- **Tables:** candidates, candidate_applications, job_postings, offer_letters (reads), employees, branches, work_locations
- **Module:** `hire`
- **Server:** extend `server/routes/recruitment.routes.ts`; job-description template routes already exist there.
- **Notes:**
  - Candidate rows are personal data: `hire` access + branch.
  - Job postings may be public; check `public.routes.ts` before restricting them.

## 2. Recruitment: hiring requests, interviews, approvals, offers, contracts (~79 calls)

- **Folders:** `client/src/features/talent-recruitment/hire/hooks/` (all files not listed in package 1) and `hire/services/`
- **Tables:** hiring_requests, interviews, candidate_approvals, approval_requests, candidate_offers, candidate_contracts, employment_contracts, offer_letters, notifications
- **Module:** `hire`
- **Server:** new `server/routes/hiring.routes.ts`, mounted at `/recruitment`.
- **Notes:**
  - Hiring-request and candidate approvals are multi-stage. Role flags on `app_roles` define who may sign: `hiring_requests_branch_approve`, `hiring_requests_hr_review`, `hiring_requests_hr_admin_approve`, `hiring_requests_chairman_approve`, `candidate_approval_*_sign`.
  - Enforce those flags on the server, block self-approval, and use conditional updates. Model this on `leave-requests.routes.ts` and `server/services/leave-decision-transaction.ts`.
  - Coordinate with package 1 if a file is shared.

## 3. Organization setup (98 calls)

- **Folders:** `client/src/features/organization/` (branches, unity, orgchart)
- **Tables:** branches, work_locations, positions, divisions, departments, job_statuses, employee_types, employee_levels, contract_types, biometric_devices, biometric_device_commands, system_settings, unity_apps, app_access, app_usage_logs
- **Modules:** `branches`, `unity-apps`, `org-chart`
- **Server:** new `organization.routes.ts`. Read endpoints already exist in `reference.routes.ts`; add writes there or in the new file.
- **Notes:**
  - Organization structure is company configuration. Writes need a company-wide role or global admin; branch-bound roles may edit only their own branch's sites.
  - **Reference caches:** the reference GETs use public caches (`ref:*` keys); invalidate them on every write.

## 4. System admin: settings, users and roles, recycle bin, audit, notifications (91 calls)

- **Folders:** `client/src/features/system-admin/` `settings/`, `admin/`, `recycle-bin/`, `audit/`, `notifications/`
- **Tables:** system_settings, app_roles, user_role_assignments, password_reset_requests, audit_logs, notifications, plus restores across employees, onboarding and offer_letters
- **Modules:** `settings`, `audit-log`, `notifications`; global admin for roles
- **Server:** extend `auth.routes.ts` admin routes where they exist; new `admin.routes.ts` for the rest.
- **Notes:**
  - Role and permission changes are the most sensitive writes in the system: global admin only. Nobody may raise their own role.
  - **System settings:** use a key allowlist like `schedule-templates.routes.ts`. SMTP and other secrets must never be returned to the client.
  - **Recycle-bin restore and delete-forever:** check access to each underlying record type.
  - Includes 6 `supabase.auth` calls in these folders. Replace them with the local auth API (`/auth/*`).

## 5. Employees and profiles (94 calls)

- **Folders:** `client/src/features/workforce/employees/`, `client/src/features/workforce/profile/`
- **Tables:** employees (43 calls), employee_rate_items, employee_field_settings, employee_settings, user_role_assignments, plus read-only lookups across many tables for the profile tabs
- **Module:** `employees`; salary/rate data also needs `payroll`
- **Server:** `employee.routes.ts`. Listing, directory and detail already apply field projection (`server/services/employee-projection.ts`).
- **Notes:**
  - Create, edit, import, change status, delete and restore.
  - Every write must check `assertRecordAccess` for the target branch, and for the new branch when moving an employee.
  - Bulk import must validate every row before writing any.
  - Profile tabs that show other modules' data (payroll, disciplinary, training, IT assets) must call those modules' endpoints, or check that module's access.

## 6. Onboarding and offboarding (95 calls)

- **Folders:**
  - `client/src/features/workforce/` `onboarding/`, `onboarding-checklist/`, `offboard/`
  - `client/src/lib/onboarding.ts`, `client/src/lib/onboardingCandidate.ts`
- **Tables:** onboarding_requests, onboarding_documents, onboarding_checklist_tasks, offboarding_requests, offboarding_tasks, employees, candidates
- **Modules:** `onboarding`, `onboarding-checklist`, `offboard`
- **Server:** new `onboarding.routes.ts`.
- **Notes:**
  - The candidate-to-employee handoff creates employees. Do it in one transaction, and require `onboarding` plus `employees` access for the target branch.
  - Employees may complete their own checklist tasks.

## 7. Movements, exits, employee relations (118 calls)

- **Folders:**
  - `client/src/features/workforce/` `movements/`, `exit/`
  - `client/src/features/employee-relations/` (training, disciplinary, performance, complaints)
- **Tables:** employee_movements, employee_exits, exit_types, exit_reason_types, training_courses, training_enrollments, room_bookings (training rooms), disciplinary_records, warning_types, performance_goals, performance_reviews, complaints_suggestions, audit_logs
- **Modules:** `exit`, `training`, `disciplinary`, `performance`, `complaints`
- **Server:** one routes file per sub-area.
- **Notes:**
  - **Complaints** are confidential. The submitter sees their own; only `complaints` holders see others. Never expose the submitter when a complaint is marked anonymous.
  - **Disciplinary and performance records:** the employee may read their own; writes need the module.
  - **Movements:** change the employee's branch or position, so check access to both the old and the new branch.
  - **Roles:** `app_roles` has `disciplinary_view_*` and `performance_view_*` flags; respect them.

## 8. Payroll, finance, benefits, self-service (83 calls)

- **Folders:** `client/src/features/payroll-finance/`, `client/src/features/self-service/`
- **Tables:** payroll_records, payroll_runs, payroll_approvals, branch_payroll_policies, branch_finance_policies, expense_records, benefit_plans, benefit_enrollments, work_logs, attendance_records, leave_requests, tasks
- **Modules:** `payroll`, `payroll-approval`, `finance`, `benefits`, `self-service`
- **Server:** new `payroll.routes.ts`, `finance.routes.ts`, `self-service.routes.ts`.
- **Notes:**
  - Payroll is the most sensitive data. An employee may read only their own payslips; everything else needs `payroll` + branch.
  - **Payroll approval** is multi-stage: no self-approval, conditional updates.
  - **Self-service** must only ever return the caller's own records. Reuse existing endpoints where they exist: `/leaves`, `/attendance/*`, `/employees/me`.

## 9. Operations, plus the rest of time & attendance (108 calls)

- **Folders:** `client/src/features/operations/` (tasks, meeting-rooms, documents, it, tools) and `client/src/features/time-attendance/` (21 remaining calls)
- **Tables:** tasks, task_activities, meeting_rooms, room_bookings, documents, document_folders, it_assets, it_tickets, tools, tool_assignments, tool_usages, attendance_records, shift_assignments, employee_exits
- **Modules:** `tasks`, `meeting-rooms`, `documents`, `it-management`, `tools`, `attendance`
- **Server:** one routes file per sub-area; attendance goes in `attendance.routes.ts`.
- **Notes:**
  - **Tasks:** assignees and creators can see their own tasks; `app_roles` has `task_view_*` flags.
  - **Meeting rooms:** `meeting_rooms_approve` governs who approves bookings.
  - **Time & attendance leftovers:**
    - mission tasks (`missionTaskSubmit.ts` uses tasks)
    - `attendanceDataFetcher.ts`, `useCreateTimeLog.ts`, `attendanceCacheService.ts`
    - leave approver context and approval-flow tab lookups
    - the `useAttendanceData` realtime channel

## 10. Shared code, announcements, reports, analytics, login calls (~88 calls)

- **Folders:**
  - `client/src/lib/` (except the two onboarding files in package 6), `client/src/components/`, `client/src/hooks/`, `client/src/services/`
  - `features/home`, `features/auth`
  - `features/system-admin/` `announcements/`, `reports/`, `analytics/`
- **Tables:** announcements, announcement_acknowledgements, notifications, fcm_tokens, audit_logs (`lib/audit.ts`), plus report and analytics reads across many tables
- **Modules:** `announcements`, `reports`, `analytics`, `notifications`
- **Notes:**
  - **`lib/audit.ts` (`logActivity`)** writes audit logs from the browser. Replace it with a server endpoint, or remove calls where the server already audits; migrated endpoints already do.
  - **Reports and analytics:** they read across modules, so scope every query by the caller's access to each module; don't return company-wide data to branch roles.
  - **`supabase.auth`:** replace the remaining calls (`lib/supabase.ts`, `notify.ts`, `roleUtils.ts`, `features/auth`) with the local auth API. This finishes Step 2.
  - **`pushNotify.ts`:** its `functions.invoke` call moves to a server endpoint.
  - Coordinate with Codex's storage work in `lib/r2-storage.ts` and `lib/s3-storage.ts`.

---

## Before any release (not packages)

- **MinIO image:** use `cgr.dev/chainguard/minio@sha256:709099319add48dfb44aa596a7070d3ddd8dd04d7ae881765719aec29df9e510` for object storage. Replace the previous SILO image; verify non-root volume permissions, health probes and bucket initialization against this exact image. The local Compose file and object-store Dockerfile are currently deleted from the working tree, so runtime configuration must be restored or replaced before validation.
- **Leave migration:** apply `20261030020000_leave_decision_history`; the leave screens depend on it.
- **Dependencies:** the current workspace uses `pnpm-lock.yaml` and `pnpm-workspace.yaml`; use `pnpm install --frozen-lockfile`. See `CODE_VALIDATION.md` for local checks. Docker build verification still requires the deleted stack files to be restored or replaced.
- **Schema drift:** the Prisma schema cannot be pushed to an empty database (one column default references another column).
- **Final cleanup:** when all packages are done, remove `@supabase/supabase-js`, the `SUPABASE_*` settings and `client/src/lib/supabase.ts` (Step 6).

## Prompt to give an agent

> Read `docs/MIGRATION_WORK_PACKAGES.md` and `docs/MIGRATION_WORK_SPLIT.md`. Claim package **N** on the status board, then migrate every Supabase call in that package's folders to Express endpoints, following the rules section. Work only in that package's folders, plus the listed shared files. Work on `docker-compose` and commit each sub-area separately with explicit paths. Run the verification steps before every commit, and mark the package done with its commit hashes.
