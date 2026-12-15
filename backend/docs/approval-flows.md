# Approval Flows

One approval engine shared by several modules. A Super Admin builds **flows** (who approves, in which order) and **assigns** them to modules. When someone submits a request, the engine picks the matching flow, freezes the reviewer list, and walks the request through its steps.

Settings page: **Administration → Approval Flows** (`/admin/approval-flows`, Super Admin only).

| Module code | Connected today |
| --- | --- |
| `time_request` | Yes |
| `asset_purchase` | Yes |
| `asset_repair` | Yes |
| `leave` | No: uses its own leave approval for now |
| `mission` | No: uses its own mission approval for now |

Only modules in `requestStartModules` (`approval-policy.ts`) can get new assignments. Leave and mission still have code paths in the engine (`applyLeaveApproval`, `applyMissionApproval`) so they can be connected later.

## Words used in this guide

| Word | Meaning |
| --- | --- |
| **Flow** | A named list of steps, built on the Flows tab. Stored in `approval_flows.steps` (JSON). |
| **Step** | One numbered stage of a flow, with a mode: `AND`, `OR` or `CC`. Several rows with the same number make one step. |
| **Reviewer rule** | Who reviews inside a step: `supervisor`, `department_head`, a specific `employee`, or a `role`. Each rule becomes one **group** of people. |
| **AND step** | Every group must approve. |
| **OR step** | One group approving is enough. |
| **CC step** | Notified only; does not block the flow. On Time Requests a CC reviewer may also approve, reject or void, and that decision is final. |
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
4. If none fits the condition, take the first scoped one. If nothing is left, there is no flow and the module uses its old behaviour.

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
- The person who filed the request is left out of approval steps, **except on Time Requests**: a supervisor who files for a team member stays an approver.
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
| A CC reviewer (Time Request only) | Approve, reject or void; **final**, the remaining steps are skipped |
| The requester | Cancel |
| A Time Request approver or CC | Void, through the Time Request void action (`allowCancel`) |

`getApprovalDecisionRole` returns `'step'`, `'cc'` or `null` for the signed-in user. The employee the request is for can never decide it.

What happens next:

- **Approve**: when the step is complete (AND: every group; OR: one group), the next step waits. Its reviewers get *Approval required*, and CC steps in between get *Step reached (CC)*. After the last step the status becomes `approved`.
- **Reject**: `rejected` straight away.
- **Cancel**: `cancelled`.
- When the request finishes, the requester and the CCs are notified. If a CC or a void closed it, the approvers still waiting are told too.

**Optimistic locking:** each save checks `version` and increments it. If two people act at once, the second gets *"The approval changed. Refresh and try again."*

### 5. Apply to the module: `applyApprovalDecisionToModule`

File: `approval-module-actions.ts`

Runs `recordApprovalDecision`, then updates the module's own request in the same transaction:

| Module | What it does |
| --- | --- |
| `time_request` | Sets the request status. On approval, writes the punches with `syncTimeRequestAttendance`. Adds an audit log entry. |
| `asset_purchase`, `asset_repair` | `applyAssetApproval` (`it-management/assets/services/asset-global-approval.ts`) |
| `leave` | `applyLeaveApproval` (`leave/services/leave-global-approval.ts`), not connected yet |
| `mission` | `applyMissionApproval` (`missions/missions/services/mission-global-approval.ts`), not connected yet |

## API

Base path `/api/v1/approval-flows`; every route needs a signed-in user. Documented in OpenAPI in `docs/openapi-approval-flows.ts`.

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

1. Add the code to `moduleSchema` and `moduleLabels` in `approval-policy.ts`, then to `requestStartModules`.
2. Make sure the database check constraints accept the code. The Modules tab shows *Needs database update* until they do.
3. In the module's create handler, inside its transaction: call `prepareRequestApproval`. If it returns a value, create the request, then call `startRequestApproval(tx, prepared, requestId, summary)`. If it returns `null`, keep the module's old approval.
4. Write an `apply…Approval` function that updates the module's request from the `ApprovalResult`, and add a branch for it in `applyApprovalDecisionToModule`.
5. Add the module's page to `approvalRequestPath.ts`, and its permission to `previewModuleAccess` in `approval-flow.routes.ts`.
6. On the frontend: show `ApprovalPreview` on the create form, and `ApprovalFlowSummary` / `ApprovalReviewLink` in the detail view.
7. Connect the module on the Modules tab and assign a flow.

## Tests

```bash
# backend
cd backend && npx tsx --test tests/unit/*.test.ts
#   global-approval-flow, time-request-approval, time-request-auto-approval,
#   asset-request-service, approval-module-storage, approval-flows-openapi

# frontend
cd frontend && npm test
#   approval-flow-step-title, time-request-auto-approval
```
