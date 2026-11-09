# Supabase → Express migration: work split

> **Superseded for assignment by `docs/MIGRATION_WORK_PACKAGES.md` (10 packages).** The rules, access decision and progress notes below still apply.

Updated 2026-10-30. Counts are client `supabase.*` call sites, **including chains split across lines** (`supabase\n  .from(...)`), which a line-based grep misses:

```sh
find client/src -name '*.ts' -o -name '*.tsx' | xargs perl -0777 -ne 'my $n = () = /\bsupabase\s*\.\s*(from|rpc|storage|channel|auth|functions|removeChannel)\b/g; print "$n $ARGV\n" if $n'
```

| | Done | Remaining | Total |
|---|---|---|---|
| Supabase calls | 209 (17%) | 987 | 1196 (at merge-base `99b83c11`) |
| Files | 47 cleaned | 277 | 324 |
| Lane split of remaining | | Codex ~434, Claude ~553 | |

The per-area tables below come from the earlier single-line count and understate each area by roughly half. Use the command above for real numbers. The largest areas: `talent-recruitment/hire` 159, `organization/branches` 89, `workforce/employees` 78, `time-attendance/attendance` 43, `workforce/onboarding` 40, `self-service` 40, `employee-relations/training` 35, `lib` 31, `system-admin/settings` 31, `time-attendance/leave` 28.

Unlisted folders: `client/src/services` (3) goes to Codex; `features/auth` (2) goes to Claude (Step 2).

Done so far: `holidays`, `holiday_types`, `leave_types`, `leave_approval_flows`, `leave_approval_groups`, `job_description_templates`, overtime create/decision/delete (`a69f951e`).

Claude lane progress (2026-10-30, remaining 930 calls):
- Overtime create/decision/delete `a69f951e`.
- Shift scheduling: unprotected `/reference/managed-shifts` fixed, master shifts `c564b7aa`.
- Schedule templates, attendance settings (`schedule_templates`, `overtime_types`), scoped schedule matrix `0fd4b54e`.
- Leave create/cancel/delete/bulk approve, the last of which bypassed the approval policy `d73ece95`.
- Leave type settings, entitlement rules, leave calendar; unprotected leave-type delete fixed `b0464a04`.
- Employee list/directory/detail no longer expose salary, ID or bank data; cache leak and unprotected create fixed `d582f3b3`.
- Leave detail and time-log employee lookups `c7423875`.

**Response cache warning:** `cacheResponse` keys by branch and URL, not by user. Never put it on a route whose response depends on the caller.

**Full-schema smoke DB:** stub tables do not work when Prisma selects every column. `prisma db push` fails on one column default, so generate the SQL and apply it with errors ignored:
`prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script | psql ... -v ON_ERROR_STOP=0`. See `scripts/smoke-employee-directory.ts`.

Fully moved: `holidays`, `holiday_types`, `leave_types`, `leave_approval_flows`, `leave_approval_groups`, `job_description_templates`.

Two agents work in parallel. **Each owns whole folders; do not edit files in the other lane.** Shared files are listed under "Rules".

## Codex lane (~126 calls)

| Area | Calls | Tables |
|---|---|---|
| Step 4: storage | in progress | `client/src/lib/s3-storage.ts`, `lib/storage.ts`, `lib/pushNotify.ts` (`functions.invoke`) |
| `client/src/lib/*` | 19 | employees(8) candidates(4) notifications(2) app_roles audit_logs candidate_applications onboarding_checklist_tasks onboarding_documents |
| `client/src/components/*` | 10 | announcement_acknowledgements(2) onboarding_documents(2) attendance_records(2) announcements onboarding_checklist_tasks shift_assignments tasks; `UrgentAnnouncementAlert` realtime channel |
| `client/src/hooks/*` | 1 + 2 realtime | fcm_tokens; `usePermissions` channel cleanup |
| `organization/branches` | 43 | work_locations(12) positions(8) branches(6) system_settings(5) divisions(4) biometric_devices(3) job_statuses(3) employees(2) |
| `organization/unity`, `orgchart` | 6 | app_access(2) app_usage_logs unity_apps employees branches |
| `operations/tasks` | 9 | attendance_records(5) task_activities(2) tasks(2) |
| `operations/meeting-rooms` | 8 | room_bookings(3) branches(3) meeting_rooms(2) |
| `operations/documents` | 7 | documents(5) document_folders(2) |
| `operations/it`, `tools` | 4 | it_assets(2) it_tickets tool_assignments |
| `system-admin/settings` | 16 | work_locations(8) branches(4) system_settings(4) |
| `home` | 3 | announcements attendance_records leave_requests |

## Claude lane (~170 calls)

| Area | Calls | Tables |
|---|---|---|
| `time-attendance/*` (remaining) | 24 | shifts(5) schedule_template_assignments(4) employees(3) schedule_templates(2) overtime_records(2) system_settings(2) leave_requests(2) shift_assignments employee_exits task_activities tasks |
| `workforce/onboarding`, `onboarding-checklist` | 19 | onboarding_checklist_tasks(8) onboarding_documents(4) onboarding_requests(4) employees(2) branches |
| `workforce/movements` | 12 | audit_logs(7) employee_movements(4) employees |
| `workforce/exit`, `offboard` | 15 | employee_exits(6) offboarding_tasks(3) employees(2) exit_reason_types(2) exit_types(2) |
| `employee-relations/*` | 30 | performance_reviews(6) training_courses(4) training_enrollments(4) disciplinary_records(4) employees(3) performance_goals(2) room_bookings(2) warning_types(2) tasks user_role_assignments complaints_suggestions |
| `payroll-finance/*` | 17 | payroll_records(4) benefit_plans(3) expense_records(3) benefit_enrollments(2) payroll_approvals(2) payroll_runs(2) employees |
| `self-service` | 8 | benefit_enrollments(3) work_logs(2) attendance_records benefit_plans payroll_records |
| `system-admin/*` except settings | 32 | app_roles(7) employees(4) announcements(3) user_role_assignments(4) announcement_acknowledgements(2) analytics reads (9) notifications |
| Step 2: `supabase.auth` calls | 11 | `getSession`/`getUser`/`refreshSession` in lib/supabase.ts, notify.ts, roleUtils.ts, settings, recycle-bin, admin hooks (Claude edits only the call sites outside Codex's folders; Codex handles `lib/` and `hooks/`) |

## Access rule for personal data (owner decision, 2026-10-30): module + branch

Supabase RLS on most tables lets every authenticated user read and write. **Do not copy that.** Every new endpoint that touches employee, candidate, payroll, benefit, disciplinary or similar data uses this rule:

1. **Global admin** (role with no branch and `is_admin` or `*`): sees everything.
2. **Role with the area's module key** (`hire`, `employees`, `payroll`, `attendance`, …; see `client/src/features/system-admin/admin/modulesConfig.ts`): may read and write within the role's branch. A role with no branch is company-wide.
3. **Everyone else**: only their own records (own payslip, own leave, own profile). Some users who see data today will lose access; this is intended.

Use the shared helper, not a hand-rolled check:
- `server/middleware/guards/module-access.middleware.ts`: `requireModuleAccess(req, 'hire')`, `getModuleAccess`, `assertRecordAccess`, `employeeScopeWhere`.
- The pure logic is in `server/services/module-access-policy.ts`, tested by `tests/unit/module-access-policy.test.ts`.

The two formerly blocked areas are now assigned:

| Area | Lane | Calls | Tables |
|---|---|---|---|
| `talent-recruitment/hire` | **Codex** | 60 | candidates(25) job_postings(8) interviews(6) candidate_approvals(4) candidate_applications(3) employees(3) branches(3) hiring_requests(2) approval_requests candidate_contracts candidate_offers notifications user_role_assignments work_locations. JD template routes already exist in `recruitment.routes.ts`; extend that file. |
| `workforce/employees`, `profile` | **Claude** | 29 | employees(13) work_locations(2) employee_rate_items(2) branches(2) candidates(2) and single reads of payroll/levels/contracts/positions/divisions/departments/leave |

### Codex's area checklist, mapped to lanes

| Area (Codex list) | Lane |
|---|---|
| Files and object storage | Codex |
| Recruitment | Codex |
| Organization | Codex |
| Operations | Codex |
| Announcements and notifications | Codex (components/lib), Claude (`system-admin/announcements`, `system-admin/notifications`) |
| Settings and audit | Codex (`system-admin/settings`), Claude (`system-admin/audit`) |
| Employees and profiles | Claude |
| Employee movements and exits | Claude |
| Onboarding and offboarding | Claude (feature folders), Codex (`lib/onboarding*.ts`) |
| Attendance and overtime | Claude |
| Leave | Claude |
| Payroll and finance | Claude |
| Benefits and NSSF | Claude |
| User and role administration | Claude |
| Employee relations | Claude |
| Reports and analytics | Claude |
| Self-service | Claude |

## Rules for both agents

- **Commits:** work only on the `docker-compose` branch; do not create other branches. One area slice per commit.
  - Commit with explicit paths (`git commit -m "..." -- <your files>`). A plain `git commit` also includes whatever the other agent has staged.
- **Server:** add a new `server/routes/<area>.routes.ts` per area, rather than growing another lane's router.
- **Shared files:** `server/routes/index.ts`, `server/docs/openapi-routes.ts`, `server/tests/unit/openapi-coverage.test.ts` and `docs/NEXT_WORKER_HANDOFF.md`. Append-only, small edits; re-read before editing.
- **Pattern:** follow `server/routes/recruitment.routes.ts` and `holidays.routes.ts`:
  - `authenticate`, then a strict zod schema, then resolve the role from `user_role_assignments` → `app_roles`, then fail closed.
  - Responses are `{ success, data }`. Errors come from `utils/http-error.js`.
- **Before each commit:**
  - `cd server && npx tsc --noEmit` (0 errors) and `npx tsx --test tests/unit/*.test.ts`.
  - Client: no new errors beyond the 7 existing ones in `tsc --noEmit -p tsconfig.app.json`.
  - A smoke script in `server/scripts/smoke-*.ts`, run against a fresh scratch database (see `smoke-recruitment-templates.ts`).
- **Realtime:** replace subscriptions with polling, as the overtime screen does. `removeChannel` calls go away with them.
- **Local type-check:** `server/node_modules/@prisma/client` was relinked to the pnpm store on 2026-10-30. If tsc reports a stack overflow or `Property 'x' does not exist on type 'TransactionClient'`, the install is broken again; it is not a code error.
- **Progress:** when an area is done, move it to a "Done" line here with the commit hash.
