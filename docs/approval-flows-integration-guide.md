# Connecting another module to approval flows

Use this guide to connect a new request type. The examples use a hypothetical Overtime module. For an existing integration, see [how Missions work](../backend/docs/approval-flows.md#mission-integration).

- Admin setup (flows, assignments): [approval-flows-admin-guide.md](approval-flows-admin-guide.md)
- Engine design, tables and API: [backend/docs/approval-flows.md](../backend/docs/approval-flows.md)

## Reference implementations

| Module | Create side | Decision side |
| --- | --- | --- |
| Time Request | `backend/modules/attendance/controllers/time-request.controller.ts` (`POST /`) | Inline branch in `approval-module-actions.ts` |
| Asset Purchase / Repair | `backend/modules/it-management/assets/services/asset-request.service.ts` | `asset-global-approval.ts` → `applyAssetApproval` |
| Mission | `backend/modules/missions/missions/services/mission-global-approval.ts` → `createMissionGroupWithApproval` or `createMissionWithApproval` | `applyMissionApproval` (same file) |

---

Time Request, Asset Purchase, Asset Repair and Mission can start global approvals. Leave has an apply function but still uses its own submission process. Check `requestStartModules` before enabling assignments.

## The pattern in one picture

```
CREATE (module's own route, ONE transaction)
  prepared = prepareRequestApproval(tx, {...})
  ├─ null      → no flow assigned → stop or use an explicit module fallback
  └─ prepared  → create the request row (status pending)
                 startRequestApproval(tx, prepared, request.id, summary)

DECIDE (shared route: POST /api/v1/approval-flows/reviews/:id/decisions)
  applyApprovalDecisionToModule(tx, instance, actor, action, remark, actorName)
  ├─ recordApprovalDecision   → engine moves to the next step, or finishes
  └─ apply<Module>Approval     → your function updates the module's request
```

The approval is linked to the request by `(module, request_id)`, which is unique in `approval_instances`. The module does not have to store the approval id, but returning it from its API makes the frontend simpler.

---

## Step-by-step

### 1. Register the module code (backend)

File: `backend/modules/approval-flows/approval-policy.ts`

```ts
export const moduleSchema = z.enum(['time_request', 'leave', 'mission', 'asset_purchase', 'asset_repair', 'mission', 'overtime']);

export const moduleLabels: Record<ApprovalModule, string> = {
  // ...
  overtime: 'Overtime Request',
};
```

Code rules: lowercase, starts with a letter, only `a-z 0-9 _`, at most 60 characters. Check the deployed database constraints. Older databases may still enforce a fixed list of module codes.

> Skip this step for `leave` and `mission`: they are already registered.

### 2. Register it on the frontend

File: `frontend/src/features/system-admin-audit/approval-flows/types.ts`

```ts
export type ApprovalModule = "time_request" | "leave" | "mission" | "asset_purchase" | "asset_repair" | "overtime";
```

### 3. Start the approval when the request is created

In the module's create handler, inside the **same transaction** that creates the request:

```ts
import { prepareRequestApproval, startRequestApproval } from '../../approval-flows/approval-flow.service.js';

const result = await prisma.$transaction(async tx => {
  const prepared = await prepareRequestApproval(tx, {
    module: 'overtime',
    employeeId: input.employee_id,      // the employee the request is for
    branchId: employee.branch_id,
    creator: req.user!.id,              // login id of whoever filed it
    // leaveDays: days,                 // leave only: enables "Minimum leave days" rules
  });

  if (!prepared) {
    // This example permits a fallback. Missions throw ConflictError here.
    return createWithOldApproval(tx, input);
  }

  const request = await tx.overtime_requests.create({ data: { ...input, status: 'pending' } });
  const approval = await startRequestApproval(tx, prepared, request.id, {
    title: `Overtime on ${input.date}`,
    fields: [
      { label: 'Hours', value: String(input.hours) },
      { label: 'Reason', value: input.reason },
    ],
    // attachments: [{ name: 'File', url }],
  });
  return { request, approval_instance_id: approval.id };
});
```

Points to keep:

- **Call `prepareRequestApproval` before creating the row.** It throws a `ConflictError` with a clear message when nobody can approve. That error should reach the user and roll back the transaction.
- **The summary** (`title`, `fields`, `attachments`) is what reviewers see on the review page and in notifications. Keep it short and readable.
- **Choose a missing-assignment policy.** Standard Missions throw `ConflictError` when `prepared === null`. Time Requests and assets support fallback approvers. Never silently approve an unmatched request.
- Use `loadApprovalListFields` for lists that follow the Mission pattern. It supplies a review ID for authorized viewers and `approval_decision_version` for eligible decision makers. Recheck authorization on the server.

### 4. Write the apply function

Create `backend/modules/<module>/services/<module>-global-approval.ts`. It receives the engine's result and updates the module's own request.

```ts
import type { Prisma, approval_instances } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import type { Actor, ApprovalResult } from '../../approval-flows/approval-flow.service.js';

/** Applies an approval result to the overtime request; fails if it is no longer pending. */
export async function applyOvertimeApproval(
  tx: Prisma.TransactionClient, instance: approval_instances, result: ApprovalResult, actor: Actor, remark: string,
) {
  const where = { id: instance.request_id, status: 'pending', deleted_at: null };
  if (result.status === 'pending') {
    // A middle step was approved: the request stays pending. Just check it still exists.
    if (!await tx.overtime_requests.findFirst({ where, select: { id: true } })) {
      throw new ConflictError('Overtime request is no longer pending');
    }
    return;
  }
  const saved = await tx.overtime_requests.updateMany({
    where,
    data: {
      status: result.status,               // 'approved' | 'rejected' | 'cancelled'
      updated_at: result.at,
      ...(result.status === 'approved' && { approved_by: actor.employeeId, approved_at: result.at }),
      ...(result.status === 'rejected' && { rejection_reason: remark }),
    },
  });
  if (!saved.count) throw new ConflictError('Overtime request changed. Refresh and try again.');
  // On approval, do the module's real work here (write attendance, payroll lines, ...).
}
```

Rules for this function:

- **Guard with `status: 'pending'` in the `where`**, and throw when `count` is 0. This stops double processing.
- `result.status === 'pending'` means a middle step was approved. Usually nothing changes on the module side.
- Map engine status to module status. A pending mission uses `pending_approval`. Final approval writes `approved`.
- Write an audit log entry if the module has one (see Time Request and Leave).
- Let the engine notify approval participants. Keep any informational notifications separate from reviewer resolution and decision rights.

### 5. Route decisions to it

File: `backend/modules/approval-flows/approval-module-actions.ts`

```ts
import { applyOvertimeApproval } from '../overtime/services/overtime-global-approval.js';

if (module === 'overtime') {
  await applyOvertimeApproval(tx, instance, result, actor, remark);
  return result;
}
```

Add the branch **before** the Time Request code at the bottom of the function: that code is the default.

### 6. Allow new assignments for it

File: `backend/modules/approval-flows/approval-policy.ts`

```ts
export const requestStartModules: ReadonlySet<string> = new Set(['time_request', 'asset_purchase', 'asset_repair', 'mission', 'overtime']);
```

Add the module only **after step 3 is deployed**. Otherwise admins can assign flows that are never used.

### 7. Preview permission and request link

File: `backend/modules/approval-flows/approval-flow.routes.ts`. Map the module code to the permission module that may create the request:

```ts
const previewModuleAccess = {
  // ...
  overtime: 'attendance',
} as const;
```

File: `frontend/src/features/system-admin-audit/approval-flows/approvalRequestPath.ts`. Add the page that opens the original request with its detail showing:

```ts
overtime: `/attendance?view=overtime&highlight=${id}`,
```

### 8. Frontend: create form and detail view

Use the shared components from `@/features/system-admin-audit/approval-flows/`, as Time Request does:

| Where | Component | Example from Time Request |
| --- | --- | --- |
| Create form | `<ApprovalPreview module="overtime" employeeId={id}>…fallback…</ApprovalPreview>` shows **Approvers Info**. The children show when no flow applies. | `CreateTimeRequestForView.tsx` |
| Request detail | `<ApprovalFlowSummary id={row.approval_instance_id} refreshKey={…} />` shows step-by-step status. | `TimeRequestDetailSections.tsx` |
| Request list or detail | `ApprovalReviewLink` opens the review (approve / reject) in a side panel. | — |

For leave, pass `leaveDays` to `ApprovalPreview` so "Minimum leave days" rules show correctly.

Disable legacy decision paths for requests managed by global approval, including when the viewer cannot see the approval ID. Both the review page and inline actions can call `approvalApi.submitDecision(instanceId, action, remark, version)`. On a conflict, reload the review before retrying.

### 9. Cancel and void (if the module has them)

If the module has its own cancel route, call the engine instead of changing the status directly:

```ts
const instance = await findRequestApproval(tx, 'overtime', requestId);
if (instance) await applyApprovalDecisionToModule(tx, instance, actor, 'cancel', remark, actorName);
```

Pass `allowCancel = true` only for an approver/CC void like Time Request's (`time-request.controller.ts`, `/:id/void`).

---

## Module-specific notes

**Leave**
- `applyLeaveApproval` already writes `leave_decision_events` and checks the leave year lock.
- Pass `leaveDays` to `prepareRequestApproval` and to `ApprovalPreview`.
- The employee's `leave_approval_condition` (AND/OR) already steers which flow is picked.
- The old leave approval (`leave` approval groups) stays as the fallback when no flow matches.

### Mission implementation notes

- [Group creation](../backend/modules/missions/missions/services/mission-global-approval.ts) prepares the lead’s flow once. The first employee owns the approval. The remaining records follow it. [Mission decisions](../frontend/src/features/missions/services/missionDecisions.ts) submit one approve or reject action for the group.
- Use the server-generated `mission_group_id` to group newly saved records. Keep the first employee’s row ID as the approval request ID. The client does not supply a group ID. Legacy matching applies only between null-group records.
- The shared review accepts requester cancellation, which stores `cancelled`. The separate Mission Void action records `rejected`. Avoid copying the Time Request `allowCancel` behavior into Mission Void.
- [Team notices](../backend/modules/missions/missions/services/mission-team-notices.ts) are read-only. Keep their recipients out of the approval snapshot unless they independently qualify as reviewers. Adding recipients to CC gives them final decision rights for Missions and Time Requests.
- [Legacy migration](../backend/scripts/start-legacy-mission-approvals.ts) targets non-deleted `todo` and `in_progress` missions with a null group ID and no existing approval. It runs in reporting mode by default. It does not migrate `done` or `cancelled` records.
- Run the [mission notice tests](../backend/scripts/test-mission-team-notices.ts) from `backend/` with `node --import tsx scripts/test-mission-team-notices.ts`. These use mock data.

### Reviewer permissions across modules

The subject cannot approve or reject. Regular steps exclude the filing login except on Time Requests and the Mission Line Supervisor rule. A supervisor filing for a direct report can approve at that configured step. CC rules retain the creator, so HR can decide a mission filed for another employee when configured as CC. The current regular step takes precedence if an account qualifies for both roles.

[Decision logic](../backend/modules/approval-flows/approval-decision.ts) restricts final CC decisions to `CC_DECIDES_MODULES` (Mission and Time Request). CC step numbers determine notification timing. They do not delay decision authority. Leave a new module out of that set if CC is informational only.

---

## Test checklist

- [ ] No assignment → verify the chosen fallback or a clear error with no saved rows.
- [ ] Assignment exists → `approval_instances` row created in the same transaction as the request.
- [ ] Create fails → no request row and no approval row are left behind.
- [ ] **Approvers Info** on the create form matches the approvers after submitting.
- [ ] AND step: waits for every group. OR step: one group is enough.
- [ ] CC never blocks a step. Verify final CC decisions for Missions and Time Requests and notification-only behavior for assets.
- [ ] Last approval → module request becomes approved, and its side effects run once.
- [ ] Reject → module request rejected with the remark.
- [ ] Requester cancel → module request cancelled.
- [ ] Two approvers at once → second one gets *The approval changed. Refresh and try again.*
- [ ] Missing supervisor → skip that rule if another eligible group remains. Fail submission when no regular approver remains.
- [ ] Inline and review page decisions enforce the same permissions and version checks.
- [ ] Review page link (`/approval-request/:id`) opens the right request.

---

## Mission regression checks

- [ ] Submit a lead and five teammates. Verify six mission rows, one pending instance and one combined notice per eligible manager account.
- [ ] Submit the same details twice. Confirm distinct group IDs, then approve one submission and verify the other remains pending. Check a legacy null-group row with the same details stays separate.
- [ ] Have HR file for another employee and decide as CC while the first step waits. Verify the recorded reviewer, final team statuses and notifications to waiting approvers.
- [ ] Open a team notice as a manager with no reviewer assignment. Check that only their reports appear, with no approval controls. Verify an unrelated account cannot open it.
- [ ] Verify direct Super Admin recording creates `record` rows without an approval instance. Verify a solo mission reaches only the managers specified by the lead’s active Mission flow. Test different supervisor and department head rules across teammates and an employee with no matching flow. A manager shared by the lead and teammates should receive one combined notice.
- [ ] Confirm that an intermediate approval leaves the group pending without a final team notice. Check final rejection and cancellation separately.

## Files touched per module (summary)

| # | File | Change |
| --- | --- | --- |
| 1 | `backend/modules/approval-flows/approval-policy.ts` | `moduleSchema`, `moduleLabels`, later `requestStartModules` |
| 2 | `frontend/.../approval-flows/types.ts` | `ApprovalModule` type |
| 3 | Module's create route or service | `prepareRequestApproval` + `startRequestApproval` |
| 4 | `backend/modules/<module>/services/<module>-global-approval.ts` | New `apply<Module>Approval` |
| 5 | `backend/modules/approval-flows/approval-module-actions.ts` | Branch to the apply function |
| 7 | `backend/modules/approval-flows/approval-flow.routes.ts` | `previewModuleAccess` |
| 7 | `frontend/.../approval-flows/approvalRequestPath.ts` | Link to the request page |
| 8 | Module's create form and detail components | `ApprovalPreview`, `ApprovalFlowSummary`, `ApprovalReviewLink` |
| 9 | Module's cancel route (if any) | Go through `applyApprovalDecisionToModule` |
