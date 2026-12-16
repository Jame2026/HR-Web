# Approval Flows: Admin Guide

This guide shows Super Admins how to set up who approves requests in the HRM system.

**Where:** Administration → **Approval Flows** (`/admin/approval-flows`)
**Who can open it:** Super Admin only. Other users see *Access Denied*.

For the technical design (tables, API, code), see [backend/docs/approval-flows.md](../backend/docs/approval-flows.md).

---

## How it works in one minute

You set up three things, one per tab:

1. **Modules**: which kinds of request use approval flows (for example Time Request, Asset Purchase).
2. **Flows**: the approval chain: who approves, in which order.
3. **Assignments**: which flow a module uses, and for which employees.

When an employee submits a request, the system finds the assignment that matches them, takes its flow, and works out the real people who must approve. That list is **frozen** on the request. If you change a flow later, requests that were already submitted keep their original approvers.

### Modules that can use approval flows today

| Module | Status |
| --- | --- |
| Time Request | Available |
| Asset Purchase | Available |
| Asset Repair | Available |
| Leave | Not yet: still uses its own leave approval |
| Mission | Not yet: still uses its own mission approval |

---

## Key terms

| Term | Meaning |
| --- | --- |
| **Flow** | A named approval chain made of numbered steps. |
| **Step** | One stage of the flow. Steps run in number order: step 1, then step 2, and so on. |
| **Reviewer** | Who reviews inside a step: Line Supervisor, Head of Department, a Specific Employee, or everyone in a Role. |
| **AND** | Every reviewer in the step must approve. |
| **OR** | One reviewer in the step approving is enough. |
| **CC** | Notify only. CC reviewers are told about the request but do not hold it up. |
| **Assignment** | Links a flow to a module, optionally only for some employees, with an **Order**. |

> **Role reviewers:** when the reviewer is a Role, any one active member of that role can approve for it.

---

## Step 1: Connect the modules (Modules tab)

1. Open the **Modules** tab.
2. Click **Create Module**.
3. Select one or more modules and click **Save**. Selected modules connect when saved.

| Badge | Meaning |
| --- | --- |
| **Connected** | Ready to use. |
| **Needs database update** | The database does not accept this module yet. Ask a developer to run the migration before assigning a flow. |
| **Planned** | Not connected to the approval engine yet (for example Leave, Mission). |

To rename a module, click **Edit**. Deleting a module also turns off its assignments.

---

## Step 2: Build a flow (Flows tab)

1. Open the **Flows** tab and click **Create Approval Flow**.
2. Choose the condition:
   - **AND**: all reviewer groups must approve.
   - **OR**: any one reviewer group is enough.
3. Enter the **Flow Name** (for example *Standard Time Request*).
4. Add steps with **Add step**, and notification-only steps with **Add CC step**.
5. For each step, set:
   - **Step** number: reviewers with the same step number share one condition.
   - **Approval condition**: AND, OR or CC.
   - **Reviewers**: click **Add reviewer**, then pick a **Reviewer type**:

     | Reviewer type | Who it becomes |
     | --- | --- |
     | Line Supervisor | The employee's supervisor (Reports To) |
     | Head of Department | The head of the employee's department |
     | Specific Employee | The employee you pick |
     | Role | All active users with that role (one of them is enough) |

   - **Display in print** (optional): untick it to hide this reviewer on printed forms.
   - **Minimum leave days** (Leave only): use this reviewer only when the leave is at least this many days. Time Requests ignore it.
6. Use the arrows to move steps up or down, then click **Save**.
7. Keep **Active** ticked for the flow to be used.

**Limits:** up to 20 steps per flow, and up to 20 reviewers per step. A flow needs at least one AND or OR step; it cannot be CC only.

### Example flow

| Step | Condition | Reviewers | Result |
| --- | --- | --- | --- |
| 1 | AND | Line Supervisor | The supervisor must approve. |
| 2 | CC | Role: HR Officer | HR is notified when step 2 is reached. |
| 3 | OR | Head of Department, Role: Operations Manager | Either one approving finishes the request. |

### Deleting a flow

You can delete a flow only if it is not assigned and has never been used. Otherwise, untick **Active** to stop using it.

---

## Step 3: Assign the flow (Assignments tab)

1. Open the **Assignments** tab and click **Assign Approval Flow**.
2. Pick the **Approval Flow**.
3. Pick one or more **Modules**. The same flow, order and scope apply to each one.
4. Set the **Order**: 1 is checked first. The first assignment that matches the employee is used. Each order number can be used once per module.
5. Optionally limit who it applies to:
   - Business Unit
   - Site
   - Department
   - Position
   - Employee Type

   Leave a filter empty (or choose *All*) to include everyone.
6. Keep **Active** ticked and click **Save**.

Use **View** on an assignment to see its full details.

### How the system picks a flow

1. It checks the module's active assignments in **Order** (1 first).
2. It keeps only those whose filters match the employee.
3. It prefers a flow that matches the employee's own approval condition (AND or OR) set on their employee profile.
4. If nothing matches, the module falls back to its old approval behaviour.

**Tip:** put specific assignments (one department, one site) at low order numbers, and a general "everyone" assignment last as a catch-all.

---

## What employees and approvers see

- **When creating a request**: an **Approvers Info** box shows the flow and the people who will approve, before submitting.
- **Approvers** get an in-app *Approval required* notification when their step is reached, and can **Approve** or **Reject** with a remark.
- **CC reviewers** are notified. On Time Requests, a CC reviewer may also approve, reject or void, and that decision is final.
- **The requester** can **Cancel** a request that is still pending, and is notified when it finishes.
- A **Reject** ends the request straight away.
- No one can approve a request filed for themselves.

---

## Troubleshooting

| Message or problem | Cause | Fix |
| --- | --- | --- |
| *This employee has no Line Supervisor assigned* (or Head of Department) | The flow needs a supervisor or head, but the employee has none. | Set Reports To or the department head on the employee or department. |
| Request fails with an approver error | A reviewer resolves to nobody: inactive employee, empty role, or no login account. | Fix the employee or role, or change the flow. |
| *Step X already uses AND/OR* | Reviewers with the same step number must share one condition. | Use a different step number or match the condition. |
| *The approval changed. Refresh and try again.* | Two people acted on the same request at once. | Refresh the page and act again. |
| The request used the old approval, not the flow | No active assignment matched the employee, or the flow is inactive. | Check the assignment filters, Order, and that both the flow and assignment are Active. |
| Changing a flow did not affect a pending request | Approvers are frozen when the request is submitted. | Expected. Only new requests use the updated flow. |
| Module shows *Needs database update* | The database does not accept the module code yet. | Ask a developer to run the migrations. |

---

## Setup checklist

- [ ] Module connected on the **Modules** tab
- [ ] Flow created, **Active**, with at least one AND or OR step
- [ ] Every employee covered has a Line Supervisor / Head of Department if the flow uses them
- [ ] Every Role reviewer has at least one active member with a login
- [ ] Assignment created, **Active**, with the right Order and filters
- [ ] A catch-all assignment (no filters) at the highest Order number
- [ ] Tested with **Approvers Info** on a new request
