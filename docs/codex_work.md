# Codex work order

Owner: **Codex**. About **451 Supabase calls** plus file storage. Details for every package: `docs/MIGRATION_WORK_PACKAGES.md`. Rules, the access decision and progress notes: `docs/MIGRATION_WORK_SPLIT.md`.

Do not edit files that belong to Claude's packages (4, 6, 7, 8, listed in `docs/claude_work.md`).

## Order

| Step | Package | Calls | Status |
|---|---|---|---|
| 1 | File storage (Step 4) | — | in progress |
| 2 | Package 3: Organization setup | 98 | in progress |
| 3 | Package 9: Operations + rest of time & attendance | 108 | in progress |
| 4 | Package 1: Recruitment, candidates and pipeline | ~78 | in progress |
| 5 | Package 2: Recruitment, hiring requests, interviews, approvals, offers, contracts | ~79 | todo |
| 6 | Package 10: Shared code, announcements, reports, analytics, login calls | ~88 | todo |
| 7 | Package 5: Employees and profiles (handed over from Claude; can run in parallel since it is already in progress) | ~60 left | in progress |

Update the Status column here, and the status board in `MIGRATION_WORK_PACKAGES.md`, as each step finishes (`done: <commit hashes>`).

## Step 1: File storage
- **Files:** `client/src/lib/r2-storage.ts`, `client/src/lib/s3-storage.ts`, `client/src/lib/storage.ts`, `server/routes/storage.routes.ts`
- **Access:** authorize upload, view/download, replacement and deletion against the business record that owns the file:
  - employee documents and avatars
  - resumes, candidate and onboarding documents
  - offers and contracts
  - leave and overtime attachments
  - task media
  - company documents
- **Private files:** support them, and migrate existing public and legacy storage references.
- **Partial guard:** `employees/<employee-id>/...`, `candidates/<candidate-id>/...`, and `resumes/<candidate-id>/...` requests now check the related record and caller scope. Other prefixes still need authorization, and the local bucket still allows anonymous downloads: these guards do not make stored files private.
- New profile resumes and employee NSSF attachments use employee-ID-scoped keys. Older shared-prefix objects still need migration.
- Candidate detail, evidence, hiring attachments, edits and merges use candidate-ID-scoped keys. The migrated candidate registration form persists the candidate before uploading to candidate-ID paths; older generic resume handlers and legacy shared-prefix objects still need migration.
- Profile avatar upload and deletion under `avatars/<account-id>/...` require the authenticated account to own that prefix. Avatar downloads remain available to authenticated users for employee directories.
- `outside-work/<task-id>/<in|out>/...` requests check the task's assignee, creator, branch and applicable task-view flags. Other task media prefixes remain legacy.
- New onboarding uploads use `onboarding-documents/<request-id>/...` and check the request's employee and branch. Older shared-prefix onboarding files still need migration and authorization.
- Signed contract operations under `contracts/<contract-id>/signed/...` require a persisted contract and branch-scoped hiring access; linked employees may read their own. Browser-only contract drafts cannot upload until persisted.
- Presigned uploads require a signed `If-None-Match: *` header to prevent replacing an existing key. Clients must send this header; verify conditional PUT and CORS support for any object-store deployment.
- **Callers:** attachment URLs stored by migrated endpoints must stay `http(s)` URLs or site paths (`/…`); the overtime endpoint rejects anything else.

## Step 2: Package 3, Organization setup (98)
- **Folders:** `client/src/features/organization/` (branches, unity, orgchart)
- **Modules:** `branches`, `unity-apps`, `org-chart`. Writes need a company-wide role or global admin; branch roles may edit only their own branch's sites.
- **Server:** new `server/routes/organization.routes.ts`. Reads already exist in `reference.routes.ts`. Invalidate the `ref:*` caches on every write.
- Employee-type migration checks: server typecheck, 33 unit tests, client hook lint and isolated organization smoke checks pass. That run reported 29 client errors outside the employee-type hook after incoming updates.
- Employee-level reads and mutations now use Express, including remarks. Company-wide write guards, strict validation, transactional audit records, cache invalidation and soft deletion pass isolated smoke checks; server typecheck, 33 unit tests and hook lint pass. That run reported 13 client errors outside the migration.
- Contract-type reads and mutations now use Express, including period and alert days. Company-wide guards, numeric/term validation, audit records, cache invalidation and soft deletion pass smoke checks; server typecheck, 33 unit tests and hook lint pass. Client typecheck reports only the seven known baseline errors.
- Division, department, position, employee-type, employee-level and contract-type management use Express. Company-wide `branches` access is required for writes; mutations invalidate the relevant reference and HTTP caches and write audit records. Their management hooks use Express instead of direct Supabase calls. Job statuses, branch mutations and biometric devices remain to migrate. Work-site reads and mutations have moved to Express (2026-11-01 continuation below). Branch directory reads and Unity grant/revoke writes have moved to Express (continuations below).

- Org-chart reads now use the projected employee directory and branch reference API; manager writes use `updateEmployee()` with the existing employees-module and branch checks. No direct Supabase calls remain in the org-chart folder. Staff no longer receive colleague phone fields from its loader; stale branch responses are ignored. Full-schema employee smoke checks cover reporting relationships, branch filtering and field projection. Server typecheck, 33 unit tests and both hook lint checks pass; client typecheck reports seven errors outside org-chart (including a concurrently edited performance hook).

- Unity catalog, access-list and activity reads now use `GET /organization/unity-apps`, requiring `unity-apps` access and the shared employee/branch scope. Deleted apps, inactive grants and deleted employees are excluded. Unattributed logs are visible only company-wide. Employee options use the projected directory API. `AppDetailPanel.tsx` grant/revoke and client audit writes have now moved to Express (see the continuation below). Server typecheck, 37 unit tests, hook lint and isolated scope smoke checks pass; client typecheck reports six existing errors outside Unity.


- **2026-10-31 continuation — Unity access:** `PUT /organization/unity-apps/:appId/access` and `DELETE /organization/unity-apps/:appId/access/:accessId` now require `unity-apps` module access and the shared employee/branch scope. All bulk targets are checked before writing; deleted apps/employees and forged actor fields are refused. Audit records use the authenticated actor and commit with the mutation. UUID idempotency keys and app locks prevent duplicate concurrent grants and prevent delayed retries from reapplying a grant/revocation after a later action. Revocation clears historical duplicate active grants. Changing an existing access level requires revoking it first. No direct Supabase calls remain in the Unity folder.
  - **Verification:** `server/scripts/smoke-unity-access.ts` passes 33 isolated HTTP/database checks (including concurrency, branch isolation, retry sequencing and audit-failure rollback). The temporary PostgreSQL container/database is removed after verification. OpenAPI includes both new routes, the grant body and required idempotency headers.
  - **Commit gate blocked by checkout baseline:** server TypeScript reports the existing admin-auth `assignmentId` mismatch and missing Prisma `employee_types` model; regenerating Prisma fixed stale `time_requests` types but exposed the schema/client mismatch for employee types. The full unit suite passes 65/66 tests; only OpenAPI coverage fails on nine existing attendance/terminal operations, with no Unity routes missing. Client dependencies are incomplete (`eslint/bin/eslint.js` is absent); client TypeScript reports 261 errors across the checkout (missing/incomplete React Router, Firebase and Vite declarations plus existing application errors), with no errors in the changed Unity component. No visual markup changed; browser/mobile interaction checks were not run. A concurrent commit, `d0019068`, captured this slice while validation was running; required repository checks still fail and Package 3 remains in progress.
  - **Repeat verification:** from `server`, run `./node_modules/.bin/tsc --noEmit`, then `node --import tsx --test tests/unit/*.test.ts`. Run `SMOKE_DATABASE_URL=<fresh-empty-scratch-db-url> SMOKE_ALLOW_SCHEMA_CHANGES=1 node --import tsx scripts/smoke-unity-access.ts` with the normal auth environment configured, then drop that scratch database. From `client`, run `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json` and `./node_modules/.bin/eslint src/features/organization/unity/components/AppDetailPanel.tsx --max-warnings 0` once dependencies are restored.


- **2026-10-31 continuation — branch directory:** `GET /organization/branches` requires `branches` access and filters branches, employee counts, device-existence flags and exact `bu_profile_<branch-id>` settings by the shared role scope. Deleted employees/branches are excluded; counts replace stale stored totals. Summaries contain no employee rows or unrelated settings. Coordinates are numeric and database times retain `HH:MM:SS`. `useBranchesData.ts` now calls this API, polls every 45 seconds only while visible, refreshes on visibility changes, aborts superseded requests, and clears failed loads. `useBranches.ts` employee detail reads use `/employees/directory?branchId=...`, with projected colleague fields and guards against stale branch responses. Null manager names no longer break search.
  - **Verification:** `server/scripts/smoke-organization-branches.ts` passes 17 HTTP/database checks against an empty isolated database, including branch scope, global/company-wide reads, deleted records, settings isolation, serialization, employee projection and immediate role revocation. Temporary database/container cleanup follows verification. The full unit runner remains 65/66 with the same nine unrelated attendance/terminal operations missing from OpenAPI; the new branch route is covered. Client TypeScript reports 257 checkout errors during concurrent work, with none in either changed branch hook; ESLint remains unavailable because client dependency files are missing. No visual markup changed; browser checks were not run. A concurrent commit, `d0019068`, captured this slice before final validation; the follow-up smoke-script response typing and work-log updates remain uncommitted because the required repository checks fail outside this change.
  - **Repeat verification:** use `./node_modules/.bin/tsx --test tests/unit/*.test.ts` and `./node_modules/.bin/tsc --noEmit` from `server`. For the smoke test, provide a fresh empty `SMOKE_DATABASE_URL` and `SMOKE_ALLOW_SCHEMA_CHANGES=1`, then run `node --import tsx scripts/smoke-organization-branches.ts` with normal auth configuration; the script generates its scratch table definitions from the checked-in Prisma schema. Drop the scratch database afterward. From `client`, run `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json` and, after restoring dependencies, `./node_modules/.bin/eslint src/features/organization/branches/hooks/useBranches.ts src/features/organization/branches/hooks/useBranchesData.ts --max-warnings 0`.


- **2026-11-01 continuation — work sites:** `useWorkSites.ts` now uses the authenticated organization API for list/create/edit/status/default/delete; all 12 direct Supabase calls are removed. The new `organization-work-sites.routes.ts` subrouter inherits authentication from the organization router and requires `branches` access plus the shared branch guard. An optional list `branchId` cannot bypass scope. Deleted sites and branches are excluded.
  - **Mutations:** strict schemas validate times, coordinates, grace periods, URLs and copy targets. Every mutation requires a UUID `Idempotency-Key`; transactional audit receipts reject changed-payload key reuse, prevent duplicate sites/copies on concurrent retries and prevent delayed retries from undoing later changes. Every target branch is checked before a bulk write. Site rows, branch copies, auto-checkout settings and actor-derived audits commit atomically; writes invalidate work-location/settings reference and HTTP caches. Existing auto-checkout settings remain in `system_settings` because Prisma has no site columns for them.
  - **Behavior changes:** defaults are selected within the site's branch, so a branch role cannot clear another branch's default. Disabling/deleting a site clears its default flag; disabled sites cannot become defaults. An existing site's branch is immutable to preserve employee/device assignments; create/copy into the destination branch instead. Zero-minute grace values remain zero. Failed saves retain the form and report the error; no legacy fallback silently drops settings. Reads abort superseded requests and cannot replace the current branch with stale responses.
  - **Verification:** `server/scripts/smoke-organization-work-sites.ts` passes 54 isolated HTTP/database checks, including scope, validation, concurrent idempotency, branch copies, branch-local defaults, soft deletion, delayed retries and rollback after copy/settings/audit failure. Full unit suite: 65/66; its only failure remains nine pre-existing attendance/terminal OpenAPI omissions. New work-site routes, strict request bodies and required idempotency headers are documented and included in route coverage. The changed hook passes ESLint with zero warnings, using the exact repository config and matching dependencies installed only under `/tmp/hrms-sites-lint`; the checkout's ESLint files are still incomplete. Server typecheck still reports only the existing admin-auth mismatch and missing `employee_types` Prisma model; client baseline has 257 errors outside this hook. No visual markup changed; browser interaction checks were not run. No commit is made while the required repository checks fail.
  - **Repeat verification:** from `server`, run `./node_modules/.bin/tsc --noEmit` and `./node_modules/.bin/tsx --test tests/unit/*.test.ts`. Provide a fresh empty `SMOKE_DATABASE_URL`, `SMOKE_ALLOW_SCHEMA_CHANGES=1` and the normal auth environment, then run `node --import tsx scripts/smoke-organization-work-sites.ts`; drop the scratch database afterward. The script builds only its required tables plus the settings key's existing unique index from the Prisma schema. From `client`, run `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json` and `./node_modules/.bin/eslint src/features/organization/branches/hooks/useWorkSites.ts --max-warnings 0` once checkout dependencies are restored. Temporary smoke databases/container are removed after verification.

## Step 3: Package 9, Operations + rest of time & attendance (108)
- **Folders:**
  - `client/src/features/operations/` (tasks, meeting-rooms, documents, it, tools)
  - `client/src/features/time-attendance/` (the remaining calls only)
- **Modules:** `tasks`, `meeting-rooms`, `documents`, `it-management`, `tools`, `attendance`
- **Role flags:** respect `task_view_*` and `meeting_rooms_approve` on `app_roles`.
- Package 7 server prerequisites are now available for Claude to adopt: `GET /hr/training/rooms`, `GET /hr/training/rooms/:roomId/schedule`, `PUT/DELETE /hr/training/courses/:courseId/room-booking`, and `GET /hr/performance/employees/:employeeId/task-stats`. Training booking requests use module + branch checks, server-side overlap detection, pending status, audits, and soft deletion. Task summaries expose only totals and enforce `task_view_all_employees` / `task_view_own_branch` for colleagues.
- Movement settings support `GET/PUT /hr/movements/change-status-types` with company-wide write authorization. Prisma's `employee_settings` model does not include the `change_status_types` field used by the legacy client, so this API stores the validated JSON in `system_settings` under `movement_change_status_types`; `/reference/work-schedule-settings` already provides the schedule read. These are server prerequisites only; Claude's package 7 client files remain untouched.
- Task list/detail, create, edit, status, activity reads and soft deletion now use `/tasks`; visibility follows ownership plus `task_view_all_employees` / `task_view_own_branch`, assignees are branch-checked, and the server writes task activity and audit records transactionally. The task page's core task and employee reads are on Express. Outside-work check-in/out and attendance synchronization now run through authenticated task APIs; the server derives the assignee, uses server timestamps, atomically updates attendance, limits evidence to the task's storage prefix, and records check-in alerts. The multi-day sync endpoint derives employee and timezone from the session/settings. Mission assignment notifications and remaining Operations modules still need migration.
- Meeting-room directory, schedules, booking data, room CRUD, booking create/edit/cancel/approval, current employee, and training attendee reads now use authenticated Express APIs. Server checks room overlap under an advisory lock, derives the booking actor from the session, enforces module/branch/approval permissions, and audits mutations. Booking creation uses an idempotency key backed by an additive RLS-protected table; room deletes are soft and UI refreshes by polling. No direct Supabase calls remain in `client/src/features/operations/meeting-rooms/`. Shared notification delivery still uses the package 10 helper. Server TypeScript and unit checks pass; client lint could not run because this checkout has no client `node_modules` installation.
- **Time & attendance leftovers:**
  - `missionTaskSubmit.ts`, `CreateMissionModal.tsx`
  - `attendanceDataFetcher.ts`, `useCreateTimeLog.ts`, `attendanceCacheService.ts`
  - the `useAttendanceData.ts` realtime channel
  - `useApproverContextData.ts`, `LeaveApprovalFlowTabContent.tsx`

## Step 4: Package 1, Recruitment: candidates and pipeline (~78)
- **Folders:**
  - `client/src/features/talent-recruitment/hire/`: `components/`, `page.tsx`, `utils/`, `hooks/candidate-detail/`
  - The hooks `candidateSaveActions.ts`, `candidateOnboardingActions.ts`, `useCandidateMutations.ts`, `useHireActions.ts`, `useHireData.ts`, `useJobMutations.ts`, `useJobDescriptionHeader.ts`
- **Module:** `hire`. Candidates are personal data: `hire` access + branch.
- **Server:** extend `server/routes/recruitment.routes.ts`. Check `public.routes.ts` before restricting job postings.

- Candidate API foundation: `GET /recruitment/candidates`, `GET /recruitment/candidates/:id`, `PATCH /recruitment/candidates/:id/rating`, `POST /recruitment/candidates/:id/documents`, and `DELETE /recruitment/candidates/:id` require `hire` access and scope records through their job branch. Branch-scoped callers cannot read unassigned or foreign-branch candidates. Writes audit the authenticated actor; deletion is soft.
- `useHireData` candidate reads, ratings, deletion, resume attachment writes, and stage-notification candidate lookups use Express. Resume uploads use candidate-ID paths. Serialized attachment appends preserve legacy resumes and simultaneous uploads; retrying the same URL does not duplicate it.
- Candidate Swagger definitions live in `server/docs/candidates.openapi.ts`, merged by `server/docs/openapi.ts`; a dedicated unit check covers every candidate route. Candidate API checks: server typecheck, 38 unit tests, recruitment hook lint, 19 full-schema candidate smoke checks and Swagger startup checks pass. Client typecheck reports 11 errors outside recruitment (including concurrent settings work).
- Candidate registration now uses `POST /recruitment/candidates` with a required UUID `Idempotency-Key`; candidate, initial application and audit are transactional. Actor-specific deterministic IDs and audited request hashes prevent duplicate concurrent retries and reject changed payloads. `PATCH /recruitment/candidates/:id/profile` accepts only basic profile fields and refuses job/stage changes. The registration/edit form uses these endpoints, persists before file uploads and can retry partially completed uploads.
- Job close/reopen and soft-delete actions now use authenticated Express routes. Each checks `hire` module and job branch access, updates conditionally, writes a server audit record, and invalidates caller-sensitive HTTP caches. Duplicate candidate rating/deletion actions also use the existing candidate API. Job status/delete definitions are included in candidate/recruitment OpenAPI coverage.
- Job posting create/edit now use strict Express schemas with branch checks, server audits, and cache invalidation. Creation requires an idempotency key and uses a transaction lock plus an audited request hash to collapse concurrent retries. The job form keeps its retry key and validates salary values before sending. Job reads outside the main loader and job rows created as part of hiring-request workflows remain Supabase-backed.
- The main recruitment loader now reads job postings from `GET /recruitment/jobs`; the endpoint filters deleted rows, projects the branch relation, and enforces `hire` plus branch scope, including caller-requested branch filters. A failed load clears stale jobs.
- Candidate detail and application reads now use scoped Express endpoints; application results are filtered by the linked job branch. Candidate/job branch access is checked for writes, and only active jobs accept an application. The server locks the candidate row and returns an existing candidate/job application on retries instead of inserting duplicates. Candidate detail rating, notes, and deletion actions now use existing APIs; stage transitions remain on Supabase pending server-side workflow rules.
- Recruitment API verification passes: server typecheck, 60 unit tests, changed-hook lint, OpenAPI route coverage, and 50 full-schema smoke checks including application scope, branch-scoped reads, salary validation, concurrent idempotent creation, and changed-payload retry rejection. Client typecheck still reports 11 errors in unrelated settings, attendance, profile, and WebAuthn files.
- Registration/profile checks: server typecheck, 50 unit tests, client lint and the full-schema candidate smoke run pass, including concurrent idempotency, CORS preflight, profile field restrictions and rollback after an application-write failure. Client typecheck reports 11 errors outside recruitment. The local application database currently lacks `public.candidates`, `public.job_postings` and `public.audit_logs`; runtime recruitment workflows require schema/data initialization before use.
- Candidate application workflows, job list/detail reads, job rows created as part of hiring-request workflows, stage transitions and remaining candidate detail workflows still need migration. Stage updates and notifications are still partly Supabase; approval-controlled transitions need the package 2 server rules.

## Step 5: Package 2, Recruitment: hiring requests, interviews, approvals, offers, contracts (~79)
- **Folders:** the rest of `client/src/features/talent-recruitment/hire/hooks/`, plus `hire/services/`
- **Approvals:** enforce the multi-stage approvals on the server with the `hiring_requests_*` and `candidate_approval_*_sign` role flags.
  - No self-approval.
  - Use conditional updates.
  - Model it on `server/routes/leave-requests.routes.ts` and `server/services/leave-decision-transaction.ts`.
- **Server:** new `server/routes/hiring.routes.ts`, mounted at `/recruitment`.

## Step 6: Package 10, Shared code, announcements, reports, analytics, login calls (~88)
- **Folders:**
  - `client/src/lib/` (except `onboarding.ts` and `onboardingCandidate.ts`, which are Claude's), `client/src/components/`, `client/src/hooks/`, `client/src/services/`
  - `features/home`, `features/auth`
  - `features/system-admin/` `announcements/`, `reports/`, `analytics/`
- **`lib/audit.ts` (`logActivity`):** move it to a server endpoint, or drop calls where the server already audits.
  - This affects Claude's packages too; tell Claude before changing its signature.
- **Reports and analytics:** scope every query by the caller's access to each module.
- **Login calls:** replace the remaining `supabase.auth` calls with the local auth API, which finishes Step 2. `pushNotify.ts` `functions.invoke` moves to the server.

## Package 5: Employees and profiles (~60 calls left)
- **Folders:** `client/src/features/workforce/employees/`, `client/src/features/workforce/profile/`
- **Already done by Claude:**
  - `7c2c13ff`: `PATCH /employees/:id`. Field-level access lives in `server/services/employee-update-policy.ts`: own contact fields; `employees` for the rest; `payroll` for pay fields; 409 on duplicate email/phone.
  - `3d150c63`: 18 client updates go through `updateEmployee()` in `employees/services/employeeService.ts`.
  - `63680457`: the add-employee modal and org pickers use `/reference/*`.
  - Your own `ec3ee106`: `PATCH /employees/:id/status`.
- **Still to do:**
  - employee create and import (`useEmployeesMutations.ts`, `components/import/importActions.ts`)
  - bulk updates (`useEmployeesSelection.ts`)
  - exports (`exports/*`)
  - the profile loader (`employeeProfileLoader.ts`, `useEmployeeProfile.ts`, `profile/hooks/useProfileData.ts`)
  - rate items, field and employee settings (`settings/*`; you have started `useEmployeeFields.ts`)
  - overview cards reading other modules (assets, training, warnings, complaints): use those modules' access
  - shift and asset updates in `useEmployeesMutations.ts`
  - `candidates` reads and updates in `EmployeeDocumentsCard.tsx` and `profileUtils.ts`
- **Notes:**
  - Use `updateEmployee()` for further employee updates.
  - Every new read of employee rows must go through `projectEmployee`.
  - Bulk import validates every row before writing any.

## Rules (short version)
1. **Commits:** work on `docker-compose` only. Commit with explicit paths: `git commit -m "..." -- <files>`.
2. **Access:** use `server/middleware/guards/module-access.middleware.ts` (module + branch rule). Never copy Supabase RLS.
3. **Employee data:** use `GET /employees/directory` and `GET /employees/:id` (client `fetchEmployeeById`). Never return raw employee rows without `projectEmployee`.
4. **Caching:** no `cacheResponse` on routes whose response depends on the caller.
5. **Sub-routers:** don't call `router.use(authenticate)` again in a sub-router mounted inside an authenticated router.
6. **Realtime:** poll (30–60 s, only while the tab is visible) instead of subscribing.
7. **Shared files:** `server/routes/index.ts`, `server/docs/openapi-routes.ts` and `server/tests/unit/openapi-coverage.test.ts` take small append-only edits; re-read each file before editing it.

## Before every commit
```sh
cd server && npx tsc --noEmit && npx tsx --test tests/unit/*.test.ts
cd ../client && npx tsc --noEmit -p tsconfig.app.json   # no new errors beyond the existing 7
npx eslint <changed files> --max-warnings 0
```
Then run a `server/scripts/smoke-<area>.ts` against a scratch database and drop it afterwards. Copy `smoke-leave-requests.ts` for stub tables, or `smoke-employee-directory.ts` for the full schema.

## 2026-11-01 — Package 3 remaining organization calls

- Migrated the remaining direct calls under `client/src/features/organization/`: job statuses, branch/profile mutations, branch working hours, biometric devices, approval employee options and site/branch selectors. Multiline-aware source scan now finds **0 direct Supabase calls** in that folder. Shared storage/auth/approval helpers remain owned by their existing packages.
- Added `server/routes/organization-configuration.routes.ts`, mounted inside the authenticated organization router. Strict branch/profile, schedule and job-status schemas reject unknown fields and invalid times/coordinates. Configuration mutations require company-wide `branches` access, a UUID `Idempotency-Key`, actor-bound durable audit receipts and a transaction. Branch and job-status deletes are soft. Cache invalidation covers branch/site/settings/job-status reference caches and HTTP caches.
- Branch/profile data, settings and audit writes now commit together. Schedule saves update the branch, live sites and their auto-checkout settings atomically. The checked-in `job_statuses` model has no code/color/status columns: these fields persist in exact `job_status_<id>` settings instead of pretending a failed database write succeeded. No schema change was made.
- Biometric hooks reuse `/attendance/terminal/overview`, `/devices` and `/devices/:id/sync-users`. No new device endpoint and no client-built machine commands were added. Device actions require `terminal` access and its existing branch checks. Sync refuses missing/invalid mapped IDs under the existing server rules; it no longer silently assigns IDs or automatically queues removal of deleted employees. Use the terminal management flow for those operations.
- Employee approval options use the projected employee directory and no longer fall back to a company-wide employee list for an empty branch. Failed approval saves no longer change local steps or report success. Failed job-status saves no longer manufacture local records.
- Work-sites slice: no edits to `useWorkSites.ts` or `organization-work-sites.routes.ts` in this run. Fixed the remaining direct branch lookup in `components/sites/SiteInfoFields.tsx` by using scoped `/organization/branches`; the profile site selector now uses the existing scoped `/organization/work-sites` read. No visual markup changed.
- Files changed this run: `branches/hooks/{useJobStatuses,useBiometricDevices,useBranchMutations}.ts`, `branches/services/{branchWorkingHoursService,organizationApi}.ts`, `branches/components/approvalFlow/useBranchApprovalFlow.ts`, `branches/components/profile/{EditCompanyProfileForm,SiteSearchSelector}.tsx`, `branches/components/sites/SiteInfoFields.tsx`; server `routes/organization.routes.ts`, new `routes/organization-configuration.routes.ts`, new `scripts/smoke-organization-configuration.ts`; append-only organization additions to `docs/openapi-routes.ts`, `tests/unit/openapi-coverage.test.ts` and this log. Claude's terminal/schema/admin-auth changes were not edited.
- Verification actually run: server `./node_modules/.bin/tsc --noEmit` passed with zero errors after the route and smoke script were added. The requested `./node_modules/.bin/tsx --test tests/unit/*.test.ts` could not start because its IPC socket was denied (`EPERM`). A direct import runner executed **65 TypeScript unit tests, all passing**, including OpenAPI coverage, using `node --import tsx --input-type=module -e "import { readdir } from 'node:fs/promises'; for (const name of (await readdir('tests/unit')).filter(name => name.endsWith('.test.ts')).sort()) await import('./tests/unit/' + name);"` from `server`. Do not interpret the separate `node --import tsx --test` result of 17 file wrappers as 66 executed tests.
- Final server rerun is not clean: dependencies changed concurrently from the previous layout to Bun links; `.bin/tsc` and `.bin/tsx` became unavailable. Invoking the installed Bun-tree TypeScript/tsx directly then reported missing generated Prisma model types/metadata (`Prisma.dmmf.datamodel`) and an Express handler type mismatch. Dependency installation/generation was not changed by this run. Re-establish the shared dependency/generation baseline and rerun the normal server gates before accepting this slice.
- Client verification used an isolated `/tmp/hrms-organization-check` source copy with the already installed dependencies from Claude's temporary client-check directory; nothing was installed into the checkout. TypeScript reported **8 errors outside organization, none within this slice** in that snapshot (not a new baseline declaration). ESLint on all nine changed client files passed with `--max-warnings 0` after fixing a cleanup-ref warning. Diff whitespace checks passed using `git -c core.whitespace=cr-at-eol diff --check` for the tracked changed source files.
- `server/scripts/smoke-organization-configuration.ts` contains 37 checks for authentication/scope, schema validation, concurrent retries, metadata persistence, schedule propagation, server-built terminal commands, soft deletion and rollback after audit failure. **It has not been run: no database is available.** Run from `server` with `SMOKE_DATABASE_URL=<fresh-empty-scratch-db-url> SMOKE_ALLOW_SCHEMA_CHANGES=1 node --import tsx scripts/smoke-organization-configuration.ts` and normal auth environment configured. The caller must dispose of the scratch database afterward. Browser, mobile and keyboard interaction checks were not run. No release/deployment or database change was performed; no rollback is needed for this review-only working-tree slice.
- Deletion provenance from this session's own history: only `README.md` and `qodana.yaml` were deleted by this session, before this run, following the user's `delete README.md qo` request ("qo" was interpreted as qodana.yaml). Neither deletion was staged by this session. This session did not delete or stage deletion of `package-lock.json`, `serve.mjs`, `.snyk`, `.vscode/settings.json`, `Dockerfile.object-store.local`, `TIME_REQUEST_DOCUMENTATION.md`, `Dockerfile`, `Dockerfile.dev`, `compose.local.yaml` or `compose.staging.yaml`; those were already deleted when inspected, and their author is unknown. No files were deleted and no git staging/commit operations were performed in this run. All changes remain uncommitted.
