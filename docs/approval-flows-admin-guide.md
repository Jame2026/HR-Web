# Approval flows for administrators

This guide shows Super Admins how to set up who approves requests in the HRM system.

**Where:** Administration → **Approval Flows** (`/admin/approval-flows`)
**Who can open it:** Super Admin only. Other users see *Access Denied*.

For the technical design (tables, API, code), see [backend/docs/approval-flows.md](../backend/docs/approval-flows.md).

---

## How it works in one minute

Use the three tabs to configure approvals.

1. **Modules** lists request types that use the engine.
2. **Flows** defines who approves and in what order.
3. **Assignments** selects a flow for a module and employee group.

When an employee submits a request, the system finds the assignment that matches them, takes its flow, and works out the real people who must approve. That list is **frozen** on the request. If you change a flow later, requests that were already submitted keep their original approvers.

### Which requests use approval flows?

| Module | When no active assignment matches |
| --- | --- |
| Mission | Submission stops. Assign a flow to the main employee. Super Admin direct recording is a separate option. |
| Time Request | The request needs a valid individual approver unless a global administrator records it directly. |
| Asset Purchase and Asset Repair | The module uses its existing submission approvers. |
| Leave | Leave still uses its own approval process. |

> **Important for HR** — The editor currently says **CC · Notify only**. On Missions and Time Requests, an eligible CC reviewer can approve or reject a pending request immediately, even before their numbered CC step. Give this role only to people authorized to make the final decision.

---

## Key terms

| Term | Meaning |
| --- | --- |
| **Flow** | A named approval chain made of numbered steps. |
| **Step** | One stage of the flow. Steps run in number order: step 1, then step 2, and so on. |
| **Reviewer** | Who reviews inside a step: Line Supervisor, Head of Department, a Specific Employee, or everyone in a Role. |
| **AND** | Every reviewer group in the step must approve. |
| **OR** | One reviewer in the step approving is enough. |
| **CC** | The flow never waits for CC. Mission and Time Request CCs have final decision authority. Asset CCs receive notifications only. |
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
| **Planned** | The module cannot yet start new global approvals. |

To rename a module, click **Edit**. Deleting a module also turns off its assignments.

---

## Step 2: Build a flow (Flows tab)

1. Open the **Flows** tab and click **Create Approval Flow**.
2. Choose the condition:
   - **AND**: all reviewer groups must approve.
   - **OR**: any one reviewer group is enough.
3. Enter the **Flow Name** (for example *Standard Time Request*).
4. Use **Add step** for regular approvals and **Add CC step** for CC reviewers. Check which modules share the flow before adding CC.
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

### Example mission for a lead and five teammates

HR selects Kos Koeuk first and adds five other employees. The system checks Kos Koeuk’s assignment and creates one shared approval for the six mission records. The other employees do not need separate assignments.

| Step | Condition | Reviewer | What happens |
| --- | --- | --- | --- |
| 1 | AND | Line Supervisor | The lead’s supervisor receives the first approval request. |
| 2 | OR | Head of Department or Operations Manager | After step 1, either reviewer can finish the normal approval. |
| 3 | CC | HR Officer role | HR can approve or reject while the request is pending. The step number controls notification timing. |

If HR approves while step 1 is waiting, all six pending records become **Approved**. The history credits HR. The waiting supervisor receives the result. The department head at step 2 can see the result on refresh but does not receive a separate notification just for being a future approver.

- A direct supervisor can use **Mission Request For** and then approve at their configured Line Supervisor step. Submission leaves the mission pending.
- HR can decide a mission filed for someone else if their account is configured as CC. An HR job title alone grants no decision rights.
- The main employee cannot decide their own mission. An additional employee who also appears in the lead’s flow can still qualify as a reviewer.
- If a person is both a waiting approver and a CC, their action counts as a regular approval first. Other required approvals can remain outstanding.

### Who receives mission notifications?

| Recipient | What they receive | What they can do |
| --- | --- | --- |
| Main employee and teammates | The backend saves an individual assignment notice for each linked account when it creates the mission. | See their assignment. The notice grants no approval rights. |
| Main employee’s reviewers | An approval request when their regular step opens. CC notifications follow step order. | Decide according to their role in the flow. |
| Each teammate’s supervisor and department head | A **Mission team update** when submitted or recorded directly, and another when the shared approval finishes. | Open a read-only summary with the leader, schedule, mission type and current status of their own team members. |

For each teammate, the system selects that employee’s own active Mission assignment. It sends a read-only notice only for **Line Supervisor** and **Head of Department** rules in AND or OR steps. CC, specific employee and role rules do not add manager recipients. If no assignment matches, the system skips that employee’s manager notice.

**Create New Mission** includes the main employee in this lookup even for a single employee. Use **Mission Request** or **Mission Request For** when approval is required.

Each manager gets one combined team notice per event, even if they supervise several teammates or hold both positions. The system checks the active assignment and reporting relationships again when the notice opens. Existing approval roles remain separate. **Do not add managers as CC just to keep them informed.**

### Mission outcomes

| Action | Result |
| --- | --- |
| An approval leaves another required group or step waiting | The mission stays **Pending Approval**. |
| The last required reviewer or HR acting as CC approves | All still-pending records become **Approved**. |
| An eligible reviewer rejects | All still-pending records become **Rejected**. |
| The requester uses **Cancel Request** on a pending review | The engine stores `cancelled`. The Missions list displays **Rejected**. |
| A reviewer uses **Void** on a pending shared mission | Voiding the lead rejects the shared mission. Voiding an individual teammate rejects that record only and sends no separate team notice. |
| A Super Admin uses **Create New Mission** with direct recording | The system saves **Record** without an approval instance and logs the action. |

Attendance shows **OBT** for approved and directly recorded missions. Refresh an already open page to see decisions made by other people.

### Deleting a flow

You can delete a flow only if it is not assigned and has never been used. Otherwise, untick **Active** to stop using it.

---

## Step 3: Assign the flow (Assignments tab)

1. Open the **Assignments** tab and click **Assign Approval Flow**.
2. Pick the **Approval Flow**.
3. Pick one or more **Modules**. The same flow, order and scope apply to each one.
4. Set the **Order**: Lower numbers take priority among compatible assignments. Each order number can be used once per module.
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
3. It picks the first scoped flow matching the employee’s AND or OR setting. Mixed AND/OR flows qualify for either setting. CC steps do not affect matching.
4. If no condition matches, it uses the first scoped assignment. If no scope matches, the module rules above apply.

**Tip:** put specific assignments (one department, one site) at low order numbers, and a general "everyone" assignment last as a catch-all.

---

## What employees and approvers see

- **When creating a request**: an **Approvers Info** box shows the flow and the people who will approve, before submitting.
- **Approvers** get an in-app *Approval required* notification when their step is reached, and can **Approve** or **Reject** with a remark.
- **CC reviewers** are notified. On Missions and Time Requests a CC decision ends the approval, including any outstanding AND groups.
- **The requester** can **Cancel** a request that is still pending, and is notified when it finishes.
- A **Reject** ends the request straight away.
- The employee whose profile determines the flow cannot decide the request.

---

## Troubleshooting

| Message or problem | Cause | Fix |
| --- | --- | --- |
| *This employee has no Line Supervisor assigned* (or Head of Department) | The flow needs a supervisor or head, but the employee has none. | Set Reports To or the department head on the employee profile. |
| Request fails with an approver error | A reviewer resolves to nobody: inactive employee, empty role, or no login account. | Fix the employee or role, or change the flow. |
| *Step X already uses AND/OR* | Reviewers with the same step number must share one condition. | Use a different step number or match the condition. |
| *The approval changed. Refresh and try again.* | Two people acted on the same request at once. | Refresh the page and act again. |
| No approval flow is assigned for missions | No active assignment covers the main employee. | Check the module, employee scope, assignment and flow activation. |
| A supervisor or department head is missing from the preview | The engine skips an unassigned reporting line if another eligible group remains. | Set the supervisor or department head directly on the employee profile before submitting. |
| A manager cannot open a team notice | The personal notice, mission or current reporting relationship is unavailable. | Check the linked account, reporting lines and whether the records were deleted. |
| Changing a flow did not affect a pending request | Approvers are frozen when the request is submitted. | Expected. Only new requests use the updated flow. |
| Module shows *Needs database update* | The database does not accept the module code yet. | Ask a developer to run the migrations. |

---

## Setup checklist

- [ ] Module connected on the **Modules** tab
- [ ] Flow created, **Active**, with at least one AND or OR step
- [ ] Every employee covered has a Line Supervisor / Head of Department if the flow uses them
- [ ] Every Role reviewer has at least one active member with a login
- [ ] Assignment created, **Active**, with the right Order and filters
- [ ] If everyone should be covered, add a catch-all assignment with the highest Order number.
- [ ] Check that Mission and Time Request CC reviewers have authority to make final decisions.
- [ ] Tested with **Approvers Info** on a new request
