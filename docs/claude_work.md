# Claude work order

Owner: **Claude**. About **387 Supabase calls** (package 5 handed to Codex on 2026-10-30). Details for every package: `docs/MIGRATION_WORK_PACKAGES.md`. Rules, the access decision and progress notes: `docs/MIGRATION_WORK_SPLIT.md`.

Do not edit files that belong to Codex's packages (1–3, 5, 9, 10 and file storage, listed in `docs/codex_work.md`).

## Order

| Step | Package | Calls | Status |
|---|---|---|---|
| 1 | Package 5: Employees and profiles | 94 | handed to Codex (partly done: 7c2c13ff, 3d150c63, 63680457) |
| 2 | Package 6: Onboarding and offboarding | 95 | done: `1cab817b`, `dfce0b5f`, `29df292b`, `314baeae`, candidate handoff (`POST /onboarding/start`, `92d7e47e`) |
| 3 | Package 8: Payroll, finance, benefits, self-service | 83 | done: `d2397f0a`, `c5bce88d`, `c7b1169e`, `b2dc3446`, clock-in/out and geofence (`37f97dd5`), outside-work reads on `/tasks` (this commit) |
| 4 | Package 7: Movements, exits, employee relations | 118 | done: latest `ce0eec5f`, plus the last 12 on Codex's endpoints from `5d696153` (`2bf28579`) |
| 5 | Package 4: System admin, settings, users and roles, recycle bin, audit, notifications | 91 | done except settings branch/work-location writes (wait on organization endpoints): users and roles (`7f6aed6a`, `b659ee4a`, `63d92aa0`), audit and notifications (`84d13dc7`), settings (`9a937eea`), recycle bin (`388178ac`) |
| 6 | Attendance terminal (`client/src/features/time-attendance/terminal/`), unassigned until now | 20 | done except the 3 clock-location writes (`work_locations`, wait on organization endpoints like settings): `/attendance/terminal` (`6f764ad3`) |

Update the Status column here, and the status board in `MIGRATION_WORK_PACKAGES.md`, as each step finishes (`done: <commit hashes>`).

## Already done
Commits `a69f951e` … `c7423875`, listed in `MIGRATION_WORK_SPLIT.md`:
- overtime, shifts, schedule templates and the matrix
- leave create, cancel, delete and bulk actions; leave settings; the leave calendar; leave detail screens
- the employee data-exposure fix

## Step 1: Package 5, Employees and profiles (94)
- **Folders:** `client/src/features/workforce/employees/`, `client/src/features/workforce/profile/`
- **Module:** `employees`; salary and rate data also needs `payroll`.
- **Server:** `server/routes/employee.routes.ts`. List, directory and detail already project fields (`server/services/employee-projection.ts`).
- **Writes:** create, edit, import, change status, delete and restore.
  - Each needs `assertRecordAccess` on the target branch, and on the new branch when an employee moves.
  - Bulk import validates every row before writing any.
- **Profile tabs:** tabs that show other modules' data must use those modules' endpoints, or check that module's access.

## Step 2: Package 6, Onboarding and offboarding (95)

**Progress (2026-10-30):**
- **Server (done, `1cab817b`):**
  - `server/routes/record-router.ts` is a reusable scoped CRUD factory: `recordRouter({ model, module, ownerPath, ownerColumn, ownerModel, ownerModelPath, selfFields, selfCreate, softDelete, filters })`. Reuse it for packages 7 and 8.
  - Endpoints: `/onboarding/requests`, `/onboarding/documents`, `/onboarding/checklist-tasks`, `/offboarding/requests`, `/offboarding/tasks`.
  - Each supports GET list (equality filters, comma lists), GET `/:id`, POST, PATCH `/:id`, DELETE `/:id`.
  - Smoke: `server/scripts/smoke-onboarding.ts` (21 checks, full-schema DB).
- **Client (done, `29df292b`):** `features/workforce/onboarding/services/recordTable.ts` is a Supabase-style builder over the record APIs. All 61 calls on the five onboarding/offboarding tables use it. `?include=employee` embeds the owning employee (`dfce0b5f`).
- **Candidate handoff done:** `POST /onboarding/start` (employee or candidate, one transaction, advisory lock per employee) and `GET /onboarding/requests/candidate-files`. Smoke: `smoke-onboarding-start.ts` (21 checks). Templates live in `server/services/onboarding-templates.ts`; a unit test keeps them equal to `client/src/lib/onboardingConstants.ts`.
- **Previously left (now done):**
  - `useOnboardingData.ts` candidate document reads
  - the candidate-to-employee handoff in `lib/onboarding.ts` and `lib/onboardingCandidate.ts`
  - Finish these after Codex's package 1 adds candidate endpoints; build the handoff as one server transaction (`POST /onboarding/from-candidate`).
- **Earlier list (lookups, activation, activity and polling now done in `314baeae`):**
  - employee/branch/role lookups in `useOffboardData`, `useChecklistData`, `checklistUtils`, `useOnboarding`, `useOnboardingChecklist`, `useOnboardingData`: use `/employees/directory`, `fetchEmployeeById`, `/reference/branches`
  - `employees.update` in `useChecklistHireMutations` and `useOnboardingStageTransitions`: use `updateEmployee()` from `employees/services/employeeService.ts`
  - the `audit_logs` read in `useChecklistHireMutations`
  - candidate reads in `useOnboardingData`
  - the candidate handoff in `lib/onboarding.ts` and `lib/onboardingCandidate.ts`
  - two realtime channels
- **Schema drift:** `offboarding_requests` has no `deleted_at` or `notes` column, so the offboarding Recycle Bin and notes edit already fail. DELETE is refused (405) instead of hard-deleting.
- The old next-step notes below still apply.
  - Many Supabase reads join employee names (`*, employees(...)`), which the record routes do not return. Either add an optional `include=employee` that returns `projectEmployee(…, false)` fields, or join on the client via `/employees/directory`.
  - The candidate-to-employee handoff (`lib/onboarding.ts`, `lib/onboardingCandidate.ts`) creates employees and updates candidates.
    - Build it as one server transaction: `POST /onboarding/from-candidate`.
    - It needs `onboarding` + `employees` access for the target branch.
    - Candidate rows belong to package 1 (Codex), so coordinate.
  - Replace the realtime channels in `useOnboardingData.ts` and `useChecklistData.ts` with polling.
- **Folders:**
  - `client/src/features/workforce/` `onboarding/`, `onboarding-checklist/`, `offboard/`
  - `client/src/lib/onboarding.ts`, `client/src/lib/onboardingCandidate.ts`
- **Modules:** `onboarding`, `onboarding-checklist`, `offboard`
- **Handoff:** the candidate-to-employee handoff runs in one transaction and needs `onboarding` plus `employees` access for the target branch.
- **Checklists:** employees may complete their own checklist tasks.
- **Server:** new `server/routes/onboarding.routes.ts`.

## Step 3: Package 8, Payroll, finance, benefits, self-service (83)

**Progress (2026-10-30):**
- **Server:** `/payroll/{records,branch-policies,runs,approvals}`, `/finance/{expenses,branch-policies}`, `/benefits/{plans,enrollments}`, `/work-logs`.
  - Branch-owned tables use `branchRecordRouter`, which provides `fieldModules`, `createAllowed`, `publicRead` and `relations`.
  - Smoke: `smoke-payroll-finance.ts` (27 checks).
- **Client:** `features/payroll-finance` is free of Supabase. In self-service, payslips, benefits, the daily report and the export are partly done.
- **Done since (`b2dc3446`):** self-service leave, own attendance and shift reads, manager/HR lookups, export menu.
- **Clock in/out done (2026-10-30):** `POST /attendance/check-in`, `/check-out` use the server clock and the web rule, ported unchanged at the owner's choice into `server/services/web-attendance-rules.ts` (parity-checked against the browser code on 76,032 cases, 0 mismatches). `GET /attendance/my-site` replaces the geofence query. The browser's auto-correct write is gone. Biometric scans still use `calculatePunch` (default 07:30, grace subtracted); aligning the two rules is an open owner decision.
- **Previously left (now done):**
  - **Clock in/out** (`useClockInOutActions.ts`, `useEmployeeAttendanceRecords.ts` update and realtime). The browser currently computes lateness and writes it directly. Move it to the server's `/attendance/check-in` and `/attendance/check-out`, and compare their lateness logic first.
  - **Geofence lookup** (`useEmployeeBranchGeofence.ts`): needs grace minutes and the four-punch flag on the branch and work location. `/employees/me` does not return those yet, and that is Codex's file (package 5).
  - **Work-outside tasks** (`WorkOutsideTab.tsx`, `useEmployeeOutsideWork.ts`, export menu): wait for Codex's package 9 tasks endpoints.
- **Original plan:**
  - **Attendance:** clock in/out upsert and updates, record lists, the realtime channel. Use the existing `/attendance/check-in`, `/attendance/check-out` and `/attendance/time-log`, or add an own-records list.
  - **Leave:** `useSelfServiceLeave*`. Use `POST /leaves` and `POST /leaves/:id/cancel`, `GET /leaves?employeeId=`, and `/reference/leave-types/settings`. The `leave_type_policies` read needs an endpoint.
  - **Tasks:** `WorkOutsideTab`, `useEmployeeOutsideWork`, the export menu. Tasks belong to Codex's package 9, so use its endpoint once it exists.
  - **Lookups:** shift assignment, work locations, employee lookups. Use `/employees/me`, `/reference/work-locations`, and an own-shift endpoint.
- **Folders:** `client/src/features/payroll-finance/`, `client/src/features/self-service/`
- **Modules:** `payroll`, `payroll-approval`, `finance`, `benefits`, `self-service`
- **Payslips:** an employee reads only their own; everything else needs `payroll` + branch.
- **Payroll approval:** multi-stage, no self-approval, conditional updates.
- **Self-service:** returns only the caller's own records; reuse `/leaves`, `/attendance/*`, `/employees/me`.
- **Server:** new `payroll.routes.ts`, `finance.routes.ts`, `self-service.routes.ts`.

## Step 4: Package 7, Movements, exits, employee relations (118)

**Progress (2026-10-30, later):**
- **Done:** `/hr` routes smoke-tested (30 checks, `smoke-employee-relations.ts`). The 73 table calls use `recordTable`. Movements no longer delete `audit_logs`, and legacy entries are read-only.
- **Most client edits landed in `05615b5e`:** that commit is labelled "merge from version-2-update)" and was made by another agent or a `git commit -a`. The final two fixes are in `9a7174d4`.
- **~33 left:**
  - employee, branch, division and department lookups: `useMovementsData`, `useExitEmployeeSearch`, the disciplinary detail cards, `usePerformanceData`, the training hooks, `useComplaintOrgData`
  - `employees.update` in `useExitMutations`: use `updateEmployee()`
  - `user_roles` and `user_role_assignments` reads in training and performance
  - the `tasks` read in `usePerformanceReviewMutations` (package 9)
  - `meeting_rooms`/`room_bookings` in training (package 9, Codex)

**Earlier note:** `server/routes/employee-relations.routes.ts` is mounted at `/hr`.
- **Next:**
  1. Write `scripts/smoke-employee-relations.ts` (copy `smoke-payroll-finance.ts`) and test the complaint anonymity and scoping first.
  2. Add the `/hr/*` tables to `recordTable`'s TABLES map, then rewrite the client calls.
- **Movements:** the client deletes `audit_logs` rows (`movementService.ts`), which is audit tampering. Drop those calls; only soft-delete `/hr/movements/:id`. Legacy entries are readable at `/hr/movements/legacy`.
- **Training rooms:** `room_bookings` and `meeting_rooms` reads belong to Codex's package 9.
- **Not yet enforced:** the `disciplinary_view_*` and `performance_view_*` role flags. Only the module + branch rule applies.
- **Folders:**
  - `client/src/features/workforce/` `movements/`, `exit/`
  - `client/src/features/employee-relations/` (training, disciplinary, performance, complaints)
- **Modules:** `exit`, `training`, `disciplinary`, `performance`, `complaints`
- **Complaints:** confidential. The submitter sees their own; never reveal the submitter of an anonymous complaint.
- **Movements:** check access to both the old and the new branch.
- **Role flags:** respect the `disciplinary_view_*` and `performance_view_*` flags.

## Step 5: Package 4 progress (2026-10-30)

- **Done: role escalation fixed.** `role-grant-policy.ts` controls `/auth/admin/roles`, invite and phone-user.
  - Branch admins grant only non-admin roles of their own branch, to their own people.
  - Nobody changes their own assignment.
  - Permanent user deletion is global-admin only.
- **Done:** `/auth/admin/app-roles` (writes are global-admin only), `/auth/admin/assignments` and `/auth/admin/password-reset-requests`.
  - The admin page no longer writes roles or assignments through Supabase, and no longer falls back to direct database writes.
  - `/auth/admin/my-role` BigInt crash fixed.
  - Smoke: `smoke-role-admin.ts`, 21 checks.
- **Smoke database:** run against your own `hrm_smoke_claude`, built from the full schema SQL. An earlier commit message (`b659ee4a`) blamed concurrent agents for leftover rows; the real cause was this script's own cleanup, fixed in `63d92aa0`.
- **Next:**
  - **settings:** `system_settings` (key allowlist; never return SMTP or other secrets), branches and work locations
  - **recycle-bin:** per record type; restore and delete-forever need access to that record
  - **audit:** `audit_logs` delete must go; the audit log is read-only
  - **notifications:** own rows only

## Step 5: Package 4, System admin, settings, users and roles, recycle bin, audit, notifications (91)
- **Folders:** `client/src/features/system-admin/` `settings/`, `admin/`, `recycle-bin/`, `audit/`, `notifications/`
- **Roles and permissions:** changes need a global admin, and nobody may raise their own role.
- **System settings:** use a key allowlist; SMTP and other secrets are never returned to the client.
- **Recycle bin:** check access to each underlying record type before restoring or deleting forever.
- **Login calls:** replace the 6 `supabase.auth` calls in these folders with the local auth API.
- **Server:** extend the `auth.routes.ts` admin routes; new `admin.routes.ts` for the rest.

## Rules (short version)
1. **Commits:** work on `docker-compose` only. Commit with explicit paths: `git commit -m "..." -- <files>`.
2. **Access:** use `server/middleware/guards/module-access.middleware.ts` (module + branch rule). Never copy Supabase RLS.
3. **Employee data:** use `GET /employees/directory` and `GET /employees/:id` (client `fetchEmployeeById`). Never return raw employee rows without `projectEmployee`.
4. **Caching:** no `cacheResponse` on routes whose response depends on the caller.
5. **Sub-routers:** don't call `router.use(authenticate)` again in a sub-router mounted inside an authenticated router.
6. **Realtime:** poll (30–60 s, only while the tab is visible) instead of subscribing.
7. **Shared files:** `server/routes/index.ts`, `server/docs/openapi-routes.ts` and `server/tests/unit/openapi-coverage.test.ts` take small append-only edits; re-read each file before editing it.
8. **Audit logging:** `lib/audit.ts` belongs to Codex (package 10). Do audit logging on the server in new endpoints, and drop client `logActivity` calls for actions the server now audits.

## Before every commit
```sh
cd server && npx tsc --noEmit && npx tsx --test tests/unit/*.test.ts
cd ../client && npx tsc --noEmit -p tsconfig.app.json   # no new errors beyond the existing 7
npx eslint <changed files> --max-warnings 0
```
Then run a `server/scripts/smoke-<area>.ts` against a scratch database and drop it afterwards. Copy `smoke-leave-requests.ts` for stub tables, or `smoke-employee-directory.ts` for the full schema.
