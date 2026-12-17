# Approval Flows

One approval engine shared by several modules. A Super Admin builds **flows** (who approves, in which order) and **assigns** them to modules. When someone submits a request, the engine picks the matching flow, freezes the reviewer list, and walks the request through its steps.

Settings page: **Administration → Approval Flows** (`/admin/approval-flows`, Super Admin only).

| Module code | Connected today |
| --- | --- |
| `time_request` | Yes |
| `asset_purchase` | Yes |
| `asset_repair` | Yes |
| `leave` | No: uses its own leave approval for now |
| `mission` | Yes, with one shared approval per standard mission submission |

Only modules in `requestStartModules` (`approval-policy.ts`) can get new assignments. Leave has an apply function but still uses its own submission process. See the [admin guide](../../docs/approval-flows-admin-guide.md) for setup and the [integration guide](../../docs/approval-flows-integration-guide.md) for adding a module.

## Words used in this guide

| Word | Meaning |
| --- | --- |
| **Flow** | A named list of steps, built on the Flows tab. Stored in `approval_flows.steps` (JSON). |
| **Step** | One numbered stage of a flow, with a mode: `AND`, `OR` or `CC`. Several rows with the same number make one step. |
| **Reviewer rule** | Who reviews inside a step: `supervisor`, `department_head`, a specific `employee`, or a `role`. Each rule becomes one **group** of people. |
| **AND step** | Every group must approve. |
| **OR step** | One group approving is enough. |
| **CC step** | Never blocks progression. On Missions and Time Requests, an eligible CC may also approve or reject immediately. Either action ends the flow. |
| **Assignment** | Links a flow to a module, with an optional scope (business unit, site, department, position, employee type) and an **Order** (`priority`). |
| **Instance** | One request going through approval. Holds a frozen **snapshot** of the reviewers, the decisions so far, and the status. |

Inside a group, any one person can act for the group. For example, a `role` rule resolves to all active members of the role, and one of them approving closes that group.

## Tables

| Table | Purpose |
| --- | --- |
| `approval_modules` | Modules connected on the Modules tab (`code`, `name`, `is_registered`). |
| `approval_flows` | Flows: `name`, `steps` JSON, `is_active`. |
| `approval_flow_assignments` | Flow ↔ module, scope arrays, `priority` (unique per module), `is_active`. |
| `approval_instances` | One row per request: `flow_snapshot`, `decisions`, `current_step`, `status`, `version`, plus `requester_user_ids` and `participant_user_ids` for who may see it. Unique on `(module, request_id)`. |

Deprecated and no longer read or written: `time_request_approval_groups`, `time_request_approval_progress`, and the `approval_flow_assignments.approval_conditions` column (always saved as `[]`).

## Request lifecycle

```
 submit request ──► prepareRequestApproval ──► startRequestApproval ──► pending
                       (match + snapshot)        (save + notify)          │
                                                                          ▼
                     applyApprovalDecisionToModule ◄── approve / reject / cancel
                       ├─ recordApprovalDecision   (engine: next step or finish)
                       └─ apply to the module      (time request / asset / …)
```

### 1. Pick the flow: `findMatchingApprovalAssignment`

File: `approval-assignment-matching.ts`

1. Load the module's active assignments whose flow is also active, sorted by Order (lowest first).
2. Keep those whose scope matches the employee. An empty filter, or one containing `All`, matches everyone. Matching ignores case.
3. Among those, prefer a flow whose approval steps all use the employee's own condition. That is the employee's `leave_approval_condition`: `AND`, otherwise `OR`. A flow mixing AND and OR suits everyone.
4. If none fits the condition, take the first scoped one. If no scope matches, return `null`. Standard mission submission fails with a conflict. Time Requests and asset requests can use their module-specific fallback approvers.

### 2. Build the snapshot: `prepareRequestApproval`

File: `approval-request-start.ts`

For each step, each reviewer rule is resolved to people by `resolveStepReviewers` (`approval-reviewer-resolution.ts`):

| Rule | Resolves to |
| --- | --- |
| `supervisor` | The employee's `reports_to`, or their line manager found by name. |
| `department_head` | `head_of_department_id`, the head found by name, or the department record's head for the branch. |
| `employee` | That employee. |
| `role` | Active employees whose user account holds the role (branch role or global role). |

Rules when resolving:

- The employee the request is for is never their own approver.
- Regular steps exclude the filing login except on Time Requests and the Mission Line Supervisor rule. A supervisor filing for a direct report can approve at that configured step. CC resolution retains the creator. HR configured as Mission CC can decide a request filed for someone else. The subject exclusion still applies at decision time.
- A missing supervisor or head is skipped, not an error. If that leaves no approver at all, the request fails with *"this employee has no Line Supervisor assigned"* (or Head of Department).
- A CC rule that finds nobody is skipped quietly. An approval rule that finds nobody (inactive employee, empty role, no login account) stops the request with a clear error.
- The same person matched by two rules of one step is listed once.
- On leave, a rule with `minimumLeaveDays` is used only when the request is at least that long.

The result is a **snapshot**: the steps with real people and login ids. Later changes to the flow, or to someone's supervisor, do not affect requests already submitted.

`GET /approval-flows/preview` runs this same function without saving, so the create form can show **Approvers Info** before submitting.

### 3. Save and notify: `startRequestApproval`

Creates the `approval_instances` row in the same transaction as the request, then sends in-app notifications:

- **Approval required** to the first waiting step.
- **Submitted (CC)** to CC steps numbered before that step.

### 4. Decide: `recordApprovalDecision`

File: `approval-decision.ts`

| Who | Can do |
| --- | --- |
| A reviewer of the waiting step | Approve or reject |
| An eligible Mission or Time Request CC | Approve or reject immediately, skipping remaining steps. |
| The requester | Cancel |
| A Time Request approver or CC | Void, through the Time Request void action with an active employee account |

`getApprovalDecisionRole` returns `'step'`, `'cc'` or `null` for the signed-in user. The subject (`instance.employee_id`) cannot approve or reject. For a group mission this check covers the lead. A teammate with an independent reviewer role may still qualify. The engine checks the current step before CC, so a dual-role reviewer's regular step takes precedence. CC eligibility uses the entire snapshot, regardless of notification timing. The decision also requires an active employee record.

What happens next:

- **Approve**: when the step is complete (AND: every group; OR: one group), the next step waits. Its reviewers get *Approval required*, and CC steps in between get *Step reached (CC)*. After the last step the status becomes `approved`.
- **Reject**: `rejected` straight away.
- **Cancel**: `cancelled`.
- The creator and subject accounts in `requester_user_ids` receive the result. With ordered CC, approval or a CC decision notifies all CCs. Regular rejection or cancellation reaches only earlier CC steps.
- A CC decision or a non-requester cancellation also notifies the remaining reviewers of the current step. Future regular steps receive no closure notification solely for being in the snapshot.

**Optimistic locking:** each save checks `version` and increments it. If two people act at once, the second gets *"The approval changed. Refresh and try again."*

### 5. Apply to the module: `applyApprovalDecisionToModule`

File: `approval-module-actions.ts`

Runs `recordApprovalDecision`, then updates the module's own request in the same transaction:

| Module | What it does |
| --- | --- |
| `time_request` | Sets the request status. On approval, writes the punches with `syncTimeRequestAttendance`. Adds an audit log entry. |
| `asset_purchase`, `asset_repair` | `applyAssetApproval` (`it-management/assets/services/asset-global-approval.ts`) |
| `leave` | `applyLeaveApproval` (`leave/services/leave-global-approval.ts`), not connected yet |
| `mission` | `applyMissionApproval` keeps pending records at `pending_approval` or applies the final status to the waiting team. |

## Mission integration

The [mission service](../modules/missions/missions/services/missions.service.ts) validates employees and access before saving a scheduled mission. Outside Work follows a separate path.

| Route under `/api/v1` | Behavior |
| --- | --- |
| `POST /missions/scheduled-task` | For a mission, the first `employeeIds` entry determines the flow. A Super Admin can set `autoApprove` to create audited `record` rows without an approval. |
| `POST /missions` | Single-record creation via `createMissionWithApproval`. |
| `POST /approval-flows/reviews/:id/decisions` | Takes an **approval instance ID**. Validates visibility and version before recording a decision and applying it to the mission. |
| `POST /missions/:id/void` | Takes a **mission row ID** and reason. Voiding the pending lead of a shared mission rejects the group. Voiding a pending follower rejects that row alone. |
| `GET /missions/:id/team-notice` | Takes the **lead mission ID**. Returns a limited read-only summary to a personal notice recipient with a current reporting relationship. |

### Group identity and status

[Mission approval helpers](../modules/missions/missions/services/mission-global-approval.ts) save one row per employee. The server generates one `missions.mission_group_id` UUID per submission, including single missions and Super Admin direct records. Only the lead owns an `approval_instances` row for a standard submission. Review APIs still take the approval instance ID and mission detail routes still take the individual row ID.

The list, approval lookup, decisions, void handling and manager notices use exact group membership for new rows. Identical titles, dates, teams and submission times can belong to separate groups. The [migration](../prisma/migrations/20261217120000_add_mission_group_id/migration.sql) indexes the nullable column and leaves existing rows unchanged.

**Legacy rows** with a null group ID can match only other null-group rows. List and approval lookup match creator, title and exact creation time. Final decisions still compare mission details and team IDs within two minutes, so identical older submissions can share a result. Older groups with several approvals close their remaining pending instances on the first final decision.

A deleted lead blocks the decision. Deleted teammates still follow the result so restoration preserves the group outcome. A final decision writes `approved`, `rejected` or `cancelled`. Void writes `rejected`. Attendance reads non-deleted `approved` and `record` rows as OBT.

### Three notification paths

1. The approval engine sends review and result notifications using the frozen snapshot.
2. Mission creation writes individual assignment notices for linked employee accounts in the same transaction. The [mission form service](../../frontend/src/features/missions/services/missionNotificationService.ts) attempts the Telegram group announcement after submission.
3. [Mission team notices](../modules/missions/missions/services/mission-team-notices.ts) reuse the ordered active Mission assignments and select a flow per teammate. Only supervisor and department head rules in AND or OR steps generate manager notices. Missing assignments produce no manager notice. Direct records include the lead in recipient resolution and read-only access checks because there is no approval instance. The backend writes one personal `system` notification per manager account per event in the transaction. Events include group submission, direct recording and a final shared decision. Intermediate approvals and individual teammate voids do not trigger this notice.

The exact title `Mission team update` and lead ID route to [the read-only page](../../frontend/src/features/missions/pages/MissionTeamNoticePage.tsx) at `/mission-team-notice/:id`. The endpoint checks the notice recipient, reloads the non-deleted lead and matching teammates, and rechecks current flow eligibility and reporting lines. It returns only the recipient’s current team names and statuses with the mission title, type, leader and schedule. It grants no access to comments, attachments or decision actions. Managers gain no entry in `participant_user_ids` or `requester_user_ids` from these notices.

## API

Base path `/api/v1/approval-flows`; every route needs a signed-in user.

**Settings: global Super Admin only**

| Method | Path | Does |
| --- | --- | --- |
| GET | `/settings` | Everything the settings page needs: flows, assignments, roles, modules, reviewer names |
| POST | `/modules` | Connect one module |
| POST | `/modules/bulk` | Connect several modules |
| PUT | `/modules/:code` | Rename a module |
| DELETE | `/modules/:code` | Remove a module; its assignments are deactivated |
| GET | `/employees` | Employee search for the "Specific Employee" reviewer |
| POST | `/flows` | Create a flow |
| PUT | `/flows/:id` | Update a flow |
| PUT | `/flows/:id/steps` | Save only the steps (step dialog on the Flows tab) |
| DELETE | `/flows/:id` | Delete a flow that is not assigned and has no approval history (otherwise deactivate it) |
| POST | `/assignments` | Create an assignment |
| POST | `/assignments/bulk` | Assign one flow to several modules |
| PUT | `/assignments/:id` | Update an assignment |
| DELETE | `/assignments/:id` | Delete an assignment |

**Requests: any user with access**

| Method | Path | Does |
| --- | --- | --- |
| GET | `/preview?module=&employeeId=` | Flow and approvers a new request would get. Needs the module's permission for that employee. |
| GET | `/reviews/:id` | One approval, for its reviewers, CCs, requester or a Super Admin |
| POST | `/reviews/:id/decisions` | `{ action, remark, version }`: approve, reject or cancel |

Time Requests also have their own void route, `POST /api/v1/attendance/time-requests/:id/void`, which goes through the same engine.

## Backend files

Folder: `backend/modules/approval-flows/`

| File | Holds |
| --- | --- |
| `approval-flow.service.ts` | Entry point that re-exports the engine functions. Import from here. |
| `approval-flow.types.ts` | `Tx`, `Actor`, `ApprovalSummary` |
| `approval-policy.ts` | Zod schemas (flow, assignment, snapshot, decision), module list and labels, `requestStartModules`, `findPendingApprovalStage` |
| `approval-assignment-matching.ts` | `findMatchingApprovalAssignment` |
| `approval-reviewer-resolution.ts` | `resolveStepReviewers`: rule → people |
| `approval-account-lookup.ts` | Finds login accounts for employees, role members, and employees by name |
| `approval-request-start.ts` | `prepareRequestApproval`, `startRequestApproval` |
| `approval-decision.ts` | `findRequestApproval`, `readApprovalState`, `recordApprovalDecision`, `getApprovalDecisionRole` |
| `approval-list-fields.ts` | Review visibility, approver names and the decision version for eligible reviewers |
| `approval-notifications.ts` | `notifyApprovalUsers`, `getCcUserIdsBetweenSteps` |
| `approval-module-actions.ts` | `applyApprovalDecisionToModule` |
| `approval-module-settings.ts` | Module storage and the database module check |
| `approval-settings.service.ts` | `loadApprovalSettings` for `GET /settings` |
| `approval-review.service.ts` | `buildApprovalPreview`, `buildApprovalReview`, `canUserViewApproval` |
| `approval-flow.routes.ts` | The routes above |

## Frontend files

Folder: `frontend/src/features/system-admin-audit/approval-flows/`

**Settings page** (`page.tsx`, `/admin/approval-flows`)

| File | Holds |
| --- | --- |
| `page.tsx` | Tabs, messages, save/delete handling, step dialog |
| `useApprovalSettingsUrl.ts` | Open tab and editor kept in the URL (`tab`, `form`, `flowId`, `condition`, `assignment`, `module`) |
| `FlowsTab.tsx`, `FlowStepsTable.tsx` | Flow cards and each flow's steps table |
| `CreateFlowDialog.tsx` | AND / OR choice when creating a flow |
| `FlowEditor.tsx`, `ApprovalStepDialog.tsx`, `ReviewerFields.tsx`, `EmployeeSelect.tsx` | Flow and step editing |
| `AssignmentsTab.tsx`, `AssignmentEditor.tsx`, `AssignmentDetailsDialog.tsx` | Assignments list, editor and View dialog |
| `ApprovalModulesTab.tsx`, `ApprovalModuleForm.tsx` | Modules list and Create / Edit Module |
| `approvalStepHelpers.ts`, `settingsNames.ts`, `settingsActions.ts`, `styles.ts` | Small helpers, shared types and classes |

**Used by request pages**

| File | Holds |
| --- | --- |
| `ApprovalPreview.tsx` | **Approvers Info** on a create form (calls `/preview`) |
| `ApprovalFlowSummary.tsx` | Step-by-step status inside a request's detail |
| `ApprovalReviewLink.tsx` | Button that opens the review in a side panel |
| `ApprovalReviewPage.tsx` | Review page `/approval-review/:id`: summary, steps, history, actions |
| `ApprovalRequestRedirect.tsx`, `approvalRequestPath.ts` | `/approval-request/:id` → the original request's page |

**Shared**

| File | Holds |
| --- | --- |
| `api.ts` | `approvalApi` calls, plus re-exports of `types.ts`, `labels.ts`, `reviewerTitles.ts`, `approvalDisplaySteps.ts`, `approvalRequestPath.ts` |

## Connecting a new module

Follow the [integration guide](../../docs/approval-flows-integration-guide.md). Decide what happens when no assignment matches before enabling new assignments in `requestStartModules`.
