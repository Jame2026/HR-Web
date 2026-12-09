# Leave Module

Reference for the leave domain: backend API, approval engine, frontend feature, and every
cross-module touchpoint. Read this before changing anything under
`backend/modules/leave/` or `frontend/src/features/leave-holidays/`.

---

## 1. Routing map

| URL | Mount | Module |
|---|---|---|
| `/leaves/*` | `backend/routes/index.ts:41` | `modules/leave/routes/leave.routes.ts` (+ `leave-request.routes.ts`) |
| `/reference/leave-*` | `modules/reference-tools/reference/routes/reference.routes.ts:50,98-104` | `leave-settings.routes.ts` + reference controller |
| `/leave` (UI) | `frontend/src/router/config.tsx:115` | `features/leave-holidays/leave/page.tsx` |
| `/leave?tab=calendar` | `config.tsx:140` | same page, calendar tab |
| `/holidays` | `config.tsx:145` | `features/leave-holidays/holidays/page.tsx` |

---

## 2. HTTP API

### Requests (`/leaves`)

| Method + path | Handler | Rules |
|---|---|---|
| `GET /leaves` | `leave.controller.ts:148` | Scope: global → all; branch → own branch; else own + direct reports. `?branchId`, `?employeeId` (CSV), `?includeDeleted=true` (global/branch only) |
| `GET /leaves/team` | `leave.controller.ts:177` | Employee picker; same scope, returns `{ employees, manager }` |
| `POST /leaves` | `leave-request-mutation.controller.ts:54` | **Primary create path.** Zod-validated, module access, annual day recalc, audit, and a transactional overlap guard (see §9.9) |
| `POST /leaves/calculate` | `leave-request-mutation.controller.ts:42` | Annual day preview from the assigned schedule |
| `POST /leaves/bulk-approve` | `:93` | Global admin only; all must be `pending`; no self-approval |
| `POST /leaves/bulk-delete` | `:78` | Soft delete; approved rows only by a global admin |
| `POST /leaves/:id/cancel` | `:112` | `pending|approved` only; appends `[Cancelled by employee: …]` to `reason` |
| `DELETE /leaves/:id` | `:132` | Soft delete (`deleted_at`, `deleted_by`) |
| `POST /leaves/:id/decision` | `leave.controller.ts:77` | **Approval.** Requires UUID `Idempotency-Key` header; body `{ action: approve|reject, stepId, note? }` |
| `GET /leaves/:id/decision-state` | `leave.controller.ts:98` | Returns `{ status, evaluation }`; `evaluation.eligibleStepIds` tells the UI which step the caller may act on |
| `GET /leaves/:id/decision-trail` | `leave.controller.ts:149` | The chain actually applied: frozen `policy_snapshot` + `leave_decision_events`. Returns `{ available:false, steps:[] }` when no chain was recorded (e.g. created directly as approved). Same visibility rules as `decision-state` |
| `POST /leaves/:id/approve` | `leave.controller.ts:69` | **Disabled** — always 503 |
| `POST /leaves/apply` | `leave.service.ts:14` | Legacy camelCase DTO path; **no frontend caller** |

### Settings / master data (`/reference`)

| Method + path | Purpose |
|---|---|
| `GET /leave-types/settings` | Active + inactive types for the settings screen |
| `PUT /leave-types` | Upsert a leave type (global admin) |
| `DELETE /leave-types/:id` | Soft delete (`is_active=false`) |
| `GET /leave-types` | Cached active types (24h) |
| `GET /leave-type-policies` | `type → default_days` |
| `GET/PUT /leave-entitlement-rules` | Entitlement rule CRUD (global admin) |
| `POST /leave-entitlement-rules/:id/toggle` · `DELETE /:id` | Enable/disable, delete |
| `GET /leave-hr-reviewers` · `PUT /leave-hr-reviewers` | `system_settings.leave_hr_reviewer_ids` |
| `GET/PUT /leave-approval-flows` | Legacy per-unit flow rows |
| `GET/PUT /leave-approval-groups` · `DELETE /:id` | **Groups used by the decision engine** |

---

## 3. Data model

Prisma (`backend/prisma/schema.prisma`):

| Model | Line | Notes |
|---|---|---|
| `leave_requests` | 2095 | `days Float`, `period daily|half|hourly`, `start_minute`/`end_minute`, `status`, `reason`, soft delete |
| `leave_types` | 2128 | `code` unique, `period_type`, `rate`, `is_unpaid`, `eligible_for`, `excluded_contract_types[]`, attachment/advance flags |
| `leave_type_policies` | 2118 | `type` PK, `default_days` |
| `leave_entitlement_rules` | 3071 | `leave_type_codes[]`, `target_criteria` JSON |
| `leave_approval_flows` | 3100 | Legacy per-unit JSON steps |
| `leave_approval_groups` | 3115 | **Used at decision time**: BU/site/dept/position/employee_type + `sort_order` + JSON `steps` |

Raw-SQL tables (not in Prisma), migration `20261030020000_leave_decision_history`:

- `leave_decision_policies(leave_request_id PK, policy_snapshot jsonb, created_at)` — frozen approver snapshot per request.
- `leave_decision_events(id, leave_request_id, actor_employee_id, idempotency_key, action endorse|approve|reject, step_id, note, created_at, UNIQUE(actor_employee_id, idempotency_key))` — immutable decision log.

Status values: `pending`, `approved`, `rejected`, `cancelled`. Soft delete via `deleted_at`/`deleted_by`.
There is **no** `leave_balances` table — see Gaps.

---

## 4. Backend layers

```
routes         leave.routes.ts / leave-request.routes.ts / leave-settings.routes.ts
controllers    leave.controller.ts            (list, team, decision, decision-state)
               leave-request-mutation.controller.ts (create, calculate, cancel, delete, bulk)
               leave-settings-data.controller.ts    (types, policies, rules)
services       leave.service.ts               (legacy apply + list)
               leave-request-mutation.service.ts    (Prisma writes + audit)
               leave-settings-data.service.ts       (types/rules, cache invalidation)
               annual-leave-schedule.ts             (schedule → shift windows)
               annual-leave-calculation.ts          (pure minute math)
               leave-decision-transaction.ts        (approval transaction)
               leave-decision-trail.service.ts      (recorded chain for the detail view)
               leave-decision-notifier.ts           (audit + notifications)
policies       leave-policy-selection.ts      (which group applies)
               leave-policy-resolver.ts       (group steps → real approver IDs)
               leave-approval-policy.ts       (pure stage evaluation)
repositories   leave.repository.ts            (overlap check, remaining days)
```

### Day calculation

`annual-leave-calculation.ts` — 8 working hours = 1 day (`minutes / 480`).
Breaks are subtracted; `half` = half of the shift's working minutes; `hourly` must lie inside
one shift and include working time; ranges crossing midnight are supported.
`annual-leave-schedule.ts:64` resolves the same shift/template used by attendance check-in, so
leave days and attendance agree. Days without a scheduled shift deduct nothing.

### Approval engine

```
policy group selection  leave-policy-selection.ts:32
  picks leave_approval_groups by business_unit/site/department/position/employment_type
  (empty or "all" = wildcard); equal sort_order for two matches → invalid (fail closed)

participant resolution  leave-policy-resolver.ts:56
  Role              → app_roles + user_role_assignments → active employees in branch (≤100)
  Employee          → step.employeeId
  Supervisor/Manager→ employee.reports_to
  Head of Department→ departments.head_of_department_id (by branch + name, must be unique)
  CC steps skipped (notifications only)
  snapshot persisted into leave_decision_policies on first decision

stage evaluation        leave-approval-policy.ts:61   (pure, no I/O)
  active steps: skip CC; `condition` supports `>=N` on leave days (else invalid)
  stages ordered by `step`; within a stage AND (default) or OR via conditionPrefix
  returns complete | pending{step, eligibleStepIds} | invalid{reason}
```

`leave-decision-transaction.ts:44` is the only writer:

1. `SELECT … FOR UPDATE` on the leave row; 404 if missing/deleted.
2. Reject self-approval; require an active employee actor.
3. Idempotency: same `(actor, key)` replays the prior result; a different payload → 409.
4. Status must be `pending`; legacy `[Stage: … Endorsed]` reasons require reconciliation.
5. Load stored snapshot or resolve a new one, parse with Zod.
6. Evaluate before → must be `pending` and the requested `stepId` must be eligible.
7. Evaluate after: `complete` → `approve`, else `endorse`; `reject` → `rejected`.
8. Insert event + update status in the same transaction.

Side effects (`leave-decision-notifier.ts:106`, best-effort, never throws): audit log,
in-app notifications to requester (+ HR reviewers CC on endorse), Telegram broadcast.

---

## 5. Frontend (`features/leave-holidays/leave/`)

`page.tsx` has four render modes plus a holidays passthrough:

| Mode | Trigger |
|---|---|
| Hub (stats, tabs, table/calendar) | default |
| Settings | `viewMode="settings"` (Leave Types, Entitlement Rules, Approval Flow, HR Reviewer; blackout/compensatory/hourly are placeholders that `alert()`) |
| Type create/edit | `viewMode="create_type"` |
| Create form | `l.showForm` (`formMode` = `self` \| `for_employee` \| `direct_create`) |
| Holidays | `?view=holidays` → `HolidaysView` |

`hooks/useLeave.ts:11` composes everything:

| Hook | Responsibility |
|---|---|
| `useLeaveData.ts` | Role/branch scope, employee source, `/leaves`, normalisation, 30s poll. Global leave access reads `/employees/directory` (the same source as the Employees and Change Status pages, so the picker is not limited to the topbar branch) and falls back to `/leaves/team?branchId=` for branch-scoped users or when the caller lacks `employees` module access. The requests list stays branch-scoped |
| `useLeaveBalances.ts` | Client-side entitlement − used − pending; stat cards |
| `leaveEntitlementResolver.ts` | **Single source of entitlement**: annual proration from the join date, contract exclusion, gender gates, per-type defaults. Used by the leave page, the create form and self-service |
| `useLeaveScopeFilter.ts` | My Requests / To Review / Team Requests + counts |
| `useLeaveFilters.ts` | Filters, search, pagination, `?highlight=` deep link |
| `useLeaveMutations.ts` | Submit: validation, annual calc, quota check, overlap check, S3 attachments encoded into `reason` |
| `useLeaveApprovalDecision.ts` | `decision-state` → `decision` with a stable `Idempotency-Key` |
| `useLeaveCancellation.ts` / `useLeaveDeletion.ts` | Cancel, delete, bulk delete, bulk approve |
| `useLeaveSettings.ts` | Leave type CRUD |
| `useLeaveCalendar.ts` | Month grid + holiday overlay |

Approval gating is **also** implemented client-side in `utils/leaveApprovalChain.ts:73`
(`canUserActOnRequest`): role-name matching, supervisor/HOD detection, employee
`leave_approval_condition` (AND/OR) and a legacy check for `[Stage: …]` prefixes in `reason`.
It drives badges and the To-Review count. The server `decision-state` is authoritative.

Companion modules: `leave-calendar/` (month/timeline/agenda views, department impact and
upcoming widgets, quick request modal, PDF/XLSX export), `leave/exports/` (printable
application slip, PDF, XLSX), `leave/services/*` (settings, approval groups, notifications,
HR reviewer cache).

---

## 6. Self-service leave

`features/self-service/` reuses the leave feature rather than duplicating it:
`useSelfServiceLeave.ts` composes `useSelfServiceLeaveData` (own requests via
`/leaves?employeeId=`, 60s poll with an approved/rejected toast), `...Balances`, and
`...Mutations` (create + cancel). `components/LeaveTab.tsx` renders the shared
`CreateLeaveForm`. Cache is module-level (`cachedLeaveData`): `fetchLeave()` and the 60s poll both
rewrite it, so a create or cancel is picked up by the next poll without an explicit invalidation.
There is no `invalidateSelfServiceLeaveCache()` helper — it was removed as unused; add one only if
a writer ever stops refreshing the cache itself.

---

## 7. Cross-module integrations

| Consumer | Touchpoint |
|---|---|
| Attendance (monthly schedule) | `CreateCellLeaveModal.tsx:107` creates leave from a roster cell (has hardcoded fallbacks: "Taing Mey", "OPS sulotion", `06/04/2020`) |
| Attendance logs | Leave status in `attendanceStatusHelper.ts`, cards, calendar expansion |
| Employees profile | `employee-profile-queries.ts:10` last 5 → `LeaveHistoryCard.tsx` |
| Dashboard | `dashboard.service.ts:14` own last 5; `:26` branch leaves in range (max 200) → `LeaveRequestsSection.tsx` |
| Analytics | `analytics.service.ts:89` report rows; `:197` aggregation → `analytics/tabs/LeaveTab.tsx` |
| Recycle bin | `leave_requests` restore under module `leave` (`recycle-bin-registry.ts:71`) |
| Data export | Leave tables listed in `business-data-export.registry.ts:48-53` |
| Missions / Working outside | Creation forms cross-check leave conflicts |
| Notifications | Client `leaveNotificationService.ts`; server `leave-decision-notifier.ts`; Telegram in both |

---

## 8. Tests

- `backend/tests/unit/annual-leave-calculation.test.ts` — minute math
- `backend/tests/unit/leave-approval-policy.test.ts` — stage evaluation
- `backend/tests/unit/leave-policy-resolver.test.ts` — participant resolution
- `backend/tests/unit/leave-policy-selection.test.ts` — group selection
- `backend/tests/integration/leave-decision-transaction.test.ts` + `.sql`
- `backend/modules/leave/tests/leave-creation.http.test.mjs`, `annual-template.http.test.mjs`
- Smoke: `backend/scripts/smoke-leave-decisions.ts`, `smoke-leave-requests.ts`, `smoke-leave-settings.ts`

---

## 9. Conventions / invariants

1. **Server is authoritative** for who may create, delete, approve, and for day counts.
   Never move a permission check to the client only.
2. **Decision history is immutable.** Never update or delete `leave_decision_events` or
   `leave_decision_policies`; corrections are new events.
3. **Policy snapshots are frozen** at first decision; changing `leave_approval_groups` must not
   retroactively change an in-flight request.
4. **Always soft delete** leave requests; never hard delete.
5. **Invalidate caches** after any mutation: `leaves:`, `attendance:`, `http:` for every request
   mutation (`invalidate()` in `leave-request-mutation.controller.ts:22`), plus `ref:leave_types`
   and `http:` for settings writes. Leaving `attendance:` out makes attendance views show stale
   presence after a leave is created or cancelled.
6. **Audit every mutation.** Request mutations go through
   `leave-request-mutation.service.audit`; decisions through `leave-decision-notifier`; leave-type
   and entitlement-rule writes through the local `audit()` helper in
   `leave-settings-data.controller.ts:31`. Audit writes are best-effort and must never fail the
   mutation itself — keep the surrounding `try/catch`.
7. **Money-grade idempotency** on decisions: client sends a UUID `Idempotency-Key` and reuses it
   on retry; the server replays rather than duplicating.
8. **Day math lives in one place** (`annual-leave-calculation.ts`); do not re-derive days in the UI
   in a way that disagrees with it.
9. **Entitlement has one implementation.** `resolveEmployeeEntitlement`
   (`leave/hooks/leaveEntitlementResolver.ts`) owns every per-employee day allowance:
   the join-month brackets (<15 compensable days = 0, 15–20 = 1, >=21 = 1.5), 1.5 days per
   remaining month capped at the base allowance, +1 seniority day per 3 completed years,
   contract exclusion (Internship/Trainee = 0), gender gates (maternity/paternity) and the
   per-type `leave_type_policies.default_days`. Never read `employees.annual_leave_days` directly
   for display — pass it in as `baseDays` only. Self-service previously did read it raw, which made
   a mid-year joiner show 18 days instead of the prorated value.
10. **Creation is overlap-guarded server-side.** `LeaveRequestMutationService.create`
    (`services/leave-request-mutation.service.ts:26`) runs in a transaction: it takes a
    `FOR UPDATE` lock on the employee row, then reuses `LeaveRepository.findOverlapping` and throws
    `409` when a `pending`/`approved` request intersects the range. The lock is what makes two
    simultaneous submissions safe. Any new create path must go through this method rather than
    calling `prisma.leave_requests.create` directly.
11. **Displayed approvals come from the recorded trail, never from configuration.** The detail view
    renders `GET /leaves/:id/decision-trail`, which reads only `leave_decision_policies` and
    `leave_decision_events`. A request created directly as `approved` (Super Admin or
    "Create New Leave") writes neither, so it shows no approvers instead of a resolved flow that
    implies somebody signed off. Never re-derive the chain in the browser from
    `getStoredApproverFlow` / `leave_approval_groups` for display.

---

## 10. Known gaps

| Gap | Detail |
|---|---|
| Duplicated create paths | `leave.service.ts` `applyLeave` still carries its own copy of the lock + overlap logic and is reachable at the unused `POST /leaves/apply`. It should be deleted once nothing references the legacy DTO |
| Client/server approval divergence | `canUserActOnRequest` (role names, `reason` tags, in-memory default flow with hardcoded UUIDs in `leaveApprovalFlowService.ts:34`) can disagree with server-resolved stages |
| Balances are client-derived | `useLeaveBalances` computes entitlement − used − pending in the browser; `LeaveRepository.getRemainingDays` reads a `leave_balances` table that does not exist, so nothing enforces balance server-side. The same formula must be reimplemented server-side before any server-side quota check is trustworthy |
| Picker scope differs from request scope | The Create Leave picker lists every employee for global users (via `/employees/directory`), while the Leave Requests list is still filtered by the topbar branch (`/leaves?branchId=`). If the branch switcher should be ignored end-to-end like the Employees page, drop `branchQuery` from the `/leaves` call too |
| Ngrok testing hosts | `frontend/vite.config.ts` allows `*.ngrok-free.dev|.app` and `.ngrok.io` for `server` and `preview`; `backend/middleware/security/cors.middleware.ts` allows the same origins **only when `NODE_ENV !== 'production'`**. Both are testing conveniences — remove them or scope them to the exact tunnel host before shipping |
| `/leaves/team?branchId=` returns 500 on a malformed UUID | `leave.controller.ts:180` takes `req.query.branchId` straight into a Prisma `where`; a non-UUID value raises `Inconsistent column data: Error creating UUID`. Validate with `z.uuid()` and return 400 |
| No balances tab by design | `components/balances/LeaveBalancesTabContent.tsx` exists but is deliberately unmounted. **Nothing enforces this any more:** the cited `frontend/tests/global-filter-toolbar.test.mjs` does not exist, and no current test in `frontend/tests/` mentions balances, so a re-add would pass CI. Confirm the product decision before mounting it, and add the guard test back if the rule still holds |
| Legacy routes still mounted | `POST /leaves/apply` is unused; `POST /leaves/:id/approve` returns 503 but is still documented in `backend/docs/openapi-core-routes.ts:87` |
| Placeholder settings tabs | Blackout date, Compensatory, Leave Hourly rules are `alert()` stubs (`LeaveSettingsView.tsx:917,963,1009`) |
| Reason field is overloaded | Attachments, remarks, category, approval condition and cancellation notes are encoded as `[Key: value]` lines inside `reason` — parsing depends on the notifier and `canUserActOnRequest` regexes |
| Duplicate leave pages | `/leave` hub and `/leave-calendar` both exist (the latter redirects), with two separate calendar implementations (`leave/components/calendar/` and `leave-calendar/`) |
| Two incompatible `calculateDays` | `leave/dateUtils.ts:19` counts **calendar days**; `leave-calendar/dateUtils.ts:20` counts **weekdays only**. The hub and self-service use the first, the calendar quick-request and exports use the second, so the same range can submit different `days`. Needs one product decision before unification |
| Non-annual day counts are client-supplied | Only annual leave is recomputed server-side (`annual-leave-schedule.ts`); for every other type the server stores the client's `days` (rounded in `leave-request-mutation.service.ts:46`). A crafted request can therefore claim any day count |
| `PUT /reference/leave-approval-flows` has no role guard | `reference.routes.ts:101` omits `requireGlobalAdmin`, unlike `leave-types` (:99) and `leave-approval-groups` (:103). Any authenticated user can overwrite a unit's legacy flow, including a unit outside their branch. Tightening must keep BU-admin branch scoping in mind (`useBranchApprovalFlow.ts` writes this endpoint) |
| Bulk approve skips the decision trail | `bulkApprove` (`leave-request-mutation.service.ts:55`) sets `status='approved'` with `updateMany`, writing no `leave_decision_events` row. The single bulk audit entry is the only record, so those approvals have no per-request history |
| Dead self-service branch | `useSelfServiceLeaveData.ts:62` builds an `empIds` "siblings" list that is always empty (the lookup is a hardcoded `[]`); it can be deleted |

---

## 11. How to extend safely

- **New leave type** → `leave_types` row (+ `leave_type_policies.default_days`), add the slug and
  theme to `getLeaveTypeSlug` / `getLeaveTypeTheme` (`leaveSettingsService.ts`), add an entitlement
  branch in `leaveEntitlementResolver.ts`, and add a `LEAVE_TYPE_CONFIG` entry in `constants.ts`.
- **New approval step type** → extend `resolveIndividualApprover` in `leave-policy-resolver.ts`
  and add a unit test; the pure evaluator must stay I/O-free.
- **New field on a request** → Prisma model + migration, create schema in
  `leave-request-mutation.controller.ts`, `LeaveRequest` type, and any export templates.
- **New consumer** (dashboard, report) → query through Prisma or add a service; never re-implement
  scope checks, reuse the controller's scope helper semantics.
