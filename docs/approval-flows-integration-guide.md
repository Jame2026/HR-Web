# Approval Flows: Connecting Another Module

How to make another request type (Leave, Mission, or a new module) use the shared approval engine.

- Admin setup (flows, assignments): [approval-flows-admin-guide.md](approval-flows-admin-guide.md)
- Engine design, tables and API: [backend/docs/approval-flows.md](../backend/docs/approval-flows.md)

**Reference implementations** (copy their pattern):

| Module | Create side | Decision side |
| --- | --- | --- |
| Time Request | `backend/modules/attendance/controllers/time-request.controller.ts` (`POST /`) | Inline branch in `approval-module-actions.ts` |
| Asset Purchase / Repair | `backend/modules/it-management/assets/services/asset-request.service.ts` | `asset-global-approval.ts` → `applyAssetApproval` |
| Mission | `backend/modules/missions/missions/services/mission-global-approval.ts` → `createMissionWithApproval` | `applyMissionApproval` (same file) |

---

## Current status

| Module code | Engine code ready | Connected to request page | Left to do |
| --- | --- | --- | --- |
| `time_request` | Yes | Yes | Nothing |
| `asset_purchase` | Yes | Yes | Nothing |
| `asset_repair` | Yes | Yes | Nothing |
| `leave` | Yes (`applyLeaveApproval`) | No | Steps 3, 6, 7, 8 |
| `mission` | Yes (`applyMissionApproval`) | Yes | Nothing |
| New module | No | No | All steps |

---

## The pattern in one picture

```
CREATE (module's own route, ONE transaction)
  prepared = prepareRequestApproval(tx, {...})
  ├─ null      → no flow assigned → keep the module's old approval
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
export const moduleSchema = z.enum(['time_request', 'leave', 'mission', 'asset_purchase', 'asset_repair', 'overtime']);

export const moduleLabels: Record<ApprovalModule, string> = {
  // ...
  overtime: 'Overtime Request',
};
```

Code rules: lowercase, starts with a letter, only `a-z 0-9 _`, at most 60 characters. The database checks this pattern, so no migration is needed for a code that follows it.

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
    // No active assignment matches: keep the module's old approval path.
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
  return { request, approvalId: approval.id };
});
```

Points to keep:

- **Call `prepareRequestApproval` before creating the row.** It throws a `ConflictError` with a clear message when nobody can approve. That error should reach the user and roll back the transaction.
- **The summary** (`title`, `fields`, `attachments`) is what reviewers see on the review page and in notifications. Keep it short and readable.
- **Keep the fallback** (`prepared === null`) until every branch has an assignment.
- Return `approval_instance_id` and `can_view_approval` in the response, as Time Request does.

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
- Map statuses if your module uses other names (Mission maps `approved` to `todo`).
- Write an audit log entry if the module has one (see Time Request and Leave).
- Notifications are sent by the engine. Do not send your own.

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
export const requestStartModules: ReadonlySet<string> = new Set(['time_request', 'asset_purchase', 'asset_repair', 'overtime']);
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

Hide or disable the module's **old** approve / reject buttons when the request has an `approval_instance_id`. Decisions must go through the review page, so that the engine records them.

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

**Mission**
- `applyMissionApproval` expects status `pending_approval` and turns an approved mission into `todo`.
- Create the mission with status `pending_approval` when a flow applies.

**Any module**
- The requester is never an approver of their own request. Only Time Request keeps a supervisor who files for a team member as an approver (`excludedCreator` in `approval-request-start.ts`). If the new module needs the same, add it there.

---

## Test checklist

- [ ] No assignment → request uses the old approval and nothing breaks.
- [ ] Assignment exists → `approval_instances` row created in the same transaction as the request.
- [ ] Create fails → no request row and no approval row are left behind.
- [ ] **Approvers Info** on the create form matches the approvers after submitting.
- [ ] AND step: waits for every group. OR step: one group is enough.
- [ ] CC reviewers notified and not blocking.
- [ ] Last approval → module request becomes approved, and its side effects run once.
- [ ] Reject → module request rejected with the remark.
- [ ] Requester cancel → module request cancelled.
- [ ] Two approvers at once → second one gets *The approval changed. Refresh and try again.*
- [ ] Employee with no supervisor → clear error, nothing saved.
- [ ] Old approve buttons hidden for requests that use a flow.
- [ ] Review page link (`/approval-request/:id`) opens the right request.

---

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
