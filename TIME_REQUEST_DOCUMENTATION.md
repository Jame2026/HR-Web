# Time Request Feature Documentation

## 1. Overview & Objective
The **Time Request** (Attendance Adjustment Request) feature enables HR personnel and managers to submit, review, and approve employee time adjustment requests (e.g. missing clock-ins, forgotten check-outs, or adjustment punches).

The implementation adheres to the **Corarl HR** design reference:
- Primary Attendance Logs view: `/#/tenant/attendance-logs/list`
- Time Requests list view: `/#/tenant/time-requests/list`

---

## 2. Core Business Rules & Permissions

```mermaid
flowchart TD
    A[HR Officer] -->|Creates on behalf of Employee| B[(time_requests Table)]
    B -->|Status: Pending| C{Supervisor Review}
    C -->|Target Employee Attempts Approval| D[BLOCKED: Self-Approval Prohibited]
    C -->|Designated Supervisor / Line Manager| E[Approved]
    C -->|Designated Supervisor / Line Manager| F[Rejected with Reason]
    E -->|Option B Sync| G[(attendance_records Table)]
    G -->|Punches updated| H[Tagged in notes: '[Time Request]']
```

1. **HR Creation on Behalf of Employee**:
   - Authorized users create requests for another employee through the **Create Time Request For** page.
   - **Create Time Request** opens a self-request page with the signed-in user's linked employee profile fixed as the target. It does not grant creation access to regular employee roles.
   - The form auto-detects the employee's designated supervisor via `employees.reports_to`.
   - Regular employees cannot create Time Requests, including for themselves. They must contact HR.
   - Creation is available to administrators and line managers with attendance access. Unresolved roles and read-only chairperson roles cannot create requests.
   - Creation buttons, direct creation URLs, and both submission forms enforce this restriction. The service checks the authenticated database permission through `can_create_time_requests()`; the audit `actorRole` argument does not grant access.
   - Database enforcement is installed by `server/prisma/migrations/20261030110000_restrict_time_request_creation/migration.sql`, which restricts the INSERT policy on `time_requests`.
   - Apply that migration before deploying the updated client: submissions fail closed if the permission function is missing or cannot be checked.
   - To repair an existing database missing `can_create_time_requests()`, run `node server/scripts/apply-time-request-permissions.mjs` from the repository root. It checks the configured Supabase project, applies only the permission function and INSERT policy in one transaction, verifies them, and reloads the API schema cache.
2. **Strict Supervisor Confirmation & Action**:
   - **Only the target employee's assigned supervisor (approver)** can view and click the `[ ✔ Approve ]` and `[ ✖ Reject ]` action buttons.
   - Non-supervisors (including system administrators, other staff, or the requester) see `Awaiting Supervisor` in the Action column.
   - Both the frontend table and backend services (`approveTimeRequest`, `rejectTimeRequest`) strictly enforce that the actor must match the designated `approver_id` or the employee's `reports_to`.
3. **Strict Self-Approval Restriction**:
   - **Target employees strictly CANNOT approve their own requests**, even if they are their own manager or supervisor.
4. **Option B Attendance Synchronization**:
   - Upon approval, the requested punch (`requested_time_in` / `requested_time_out`) is synced directly to `attendance_records` for that employee and date.
   - The reason is preserved in `notes` prefixed with `[Time Request]`.
   - Visual chips (`[ ⏱️ Time Request ]`) render on the table row, card, and record drawer.

---

## 3. Database Schema (`time_requests`)

### Migration & Table Definition
- Migration file: `server/prisma/migrations/20261030100000_create_time_requests/migration.sql`
- Prisma Schema: `server/prisma/schema.prisma`

```sql
CREATE TABLE IF NOT EXISTS public.time_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    requested_time_in TIME WITHOUT TIME ZONE,
    requested_time_out TIME WITHOUT TIME ZONE,
    reason TEXT NOT NULL,
    remark TEXT,
    approver_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    created_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_time_requests_emp_date ON public.time_requests(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_time_requests_status ON public.time_requests(status);
CREATE INDEX IF NOT EXISTS idx_time_requests_approver ON public.time_requests(approver_id);
```

---

## 4. UI & Navigation Flow (Corarl HR Pattern)

### A. Header Navigation on Attendance Logs (`Attendance Logs ▾`)
When on the primary attendance logs page, the top-right button displays **`Attendance Logs ▾`** with a solid blue style (`#253C7D`). Clicking it opens the dropdown:

| Menu Item | Icon | Action / Destination |
| :--- | :--- | :--- |
| **Sync From Device** | `ri-refresh-line` | Triggers biometric terminal fetch & refreshes attendance logs |
| **Time Request** *(highlighted)* | `ri-time-line` | Displays pending count badge; **navigates to Time Request list** |
| **Schedule Request** | `ri-calendar-event-line` | Navigates to the Attendance Schedule tab |
| **Export to Excel** | `ri-file-excel-2-line` | Generates and downloads Excel report (`.xlsx`) |
| **Log Attendance Manually** | `ri-fingerprint-line` | Opens manual clock-in modal |

### B. Header Navigation on Time Request (`Time Request ▾`)
When navigating to the Time Request page:
- Header title dynamically displays **`Time Request`**.
- Top-right action button switches to **`[ Time Request ▾ ]`**.
- Clicking it opens the Corarl HR action menu:

| Menu Item | Icon | Action / Destination |
| :--- | :--- | :--- |
| **Create Time Request** | `ri-time-line` | Opens `?view=request` with the signed-in employee's profile and assigned approver; no employee selector |
| **Create Time Request For** | `ri-user-add-line` | Opens `?view=request-for` with the employee selector for authorized users |
| **Time Request Setting** | `ri-settings-3-line` | Informs user of supervisor approval & self-approval policies |
| **Attendance Logs** | `ri-calendar-check-line` | **Navigates back to the Attendance Logs list** |
| **Export to Excel** | `ri-file-excel-2-line` | Exports time requests to Excel / CSV |

### C. Direct Visual Chip Navigation
Clicking the `[ ⏱️ Time Request ]` badge anywhere in the application navigates directly to the Time Request list page:
- **Table Row**: `AttendanceTableRow.tsx`
- **Mobile Card**: `AttendanceCardItem.tsx`
- **Detail Drawer**: `RecordDetailsBody.tsx`

URL parameters synchronize to `?view=time-requests` without requiring full-page reloads.

### D. "Create Time Request For" Dedicated Page Form (`/#/tenant/time-requests/request-for`)
Clicking **`Create Time Request For`** or **`New Time Request`** opens the employee-selection form below. **`Create Time Request`** instead opens `?view=request` using the same full-width layout with the signed-in employee fixed as the target: their profile appears immediately, employee selection and the Rate field are hidden, and an unavailable linked profile blocks submission. Both pages use the actual supervisor or HR approver and preserve the prohibition on self-approval. Missing profile data is shown as unavailable rather than replaced with example values.

#### 1. Employee Search Combobox (Screenshot 1: `media_1793330431445.png`)
- Field: `Employee Name *`
- Input field: search box with text cursor and `Search...` placeholder.
- Custom dropdown list with 2-line items:
  - **Line 1 (Bold)**: Full employee name (e.g. `Eang Vouchlim`, `Son Saren`, `Ron vireak`).
  - **Line 2 (Muted / Subtitle)**: `[Employee Code] [Designation]` (e.g. `3894 Beauty Advisor 1`, `3702 Staff, Dry 2`).
  - **Active State**: Solid primary blue background (`#0077b6`) with white bold text when hovered or keyboard-selected.

#### 2. Selected Employee Profile Card (Screenshot 2: `media_1793330442610.png`)
- Upon selection, input shows `[ Son Saren                     ✖ ▾ ]` with blue clear button and caret.
- Directly below, the Employee Profile Card renders:
  - **Left**: Circular employee avatar with green pill badge **`Employed`** (`#10b981`) underneath.
  - **Right**: 3-column metadata grid:
    - **Column 1**: Full Name (`Son Saren`), Employee Code (`3702`), Designation (`Staff, Dry 2`), Department (`OPERATIONS`).
    - **Column 2**: Supervisor (`Hun Khun`), Employee Type (`FULL-TIME`), Contract Type (`PERMANENT (UDC)`).
    - **Column 3**: Site (`SHV5001`), Rate (`USD *****` with `[ Monthly ]` `[ Gross ]` tags and `👁` privacy toggle), Joining Date (`05/05/2025`).

#### 3. TIME REQUEST INFO Section & Action Bar (Screenshot 2)
- Horizontal divider line separates `EMPLOYEE INFO` from `TIME REQUEST INFO`.
- Section header **`TIME REQUEST INFO`** (`text-sm font-bold text-[#0077b6]`) with right-aligned **`[ ⊕ Browse ]`** button.
- Clean adjustment table with headers: `No.` | `Date` | `Schedules` | `Original Clock In-Out` | `New Clock In-Out` | `Remark`.
- Initial state shows centered `No records found`.
- Below table: General multiline `Remark` textarea.

#### 4. APPROVERS INFO Section (Screenshot 2 & Screenshot 5)
- Horizontal divider line separates `TIME REQUEST INFO` from `APPROVERS INFO`.
- Header: **`APPROVERS INFO`** (`text-sm font-bold text-[#0077b6]`).
- Empty state: Centered muted `No Approver` text.
- Assigned state: Solid blue banner **`Step 1`** centered with background `#5b9bd5` and Approver Card.

#### 5. ATTACHMENT INFO Section
- Horizontal divider line separates `APPROVERS INFO` from `ATTACHMENT INFO`.
- Header: **`ATTACHMENT INFO`** (`text-sm font-bold text-[#0077b6]`).
- Row with file uploader dashed area and browse trigger.
- Horizontal divider line separates `ATTACHMENT INFO` from footer action buttons (`Save ▾`, `Discard`).

#### 6. "Browse Attendance Log" Modal with "Show by Day" (Screenshots 3 & 4)
Clicking **`[ ⊕ Browse ]`** opens the modal dialog configured for single-day attendance inspection:
- **Top Filter Controls**:
  - Attached search: `Search...` input with attached blue magnifying glass button `[ 🔍 ]`.
  - **Day-by-Day Date Navigator**:
    - Left arrow `<`: Navigates to the previous single day (e.g. `31/10/2026 - 31/10/2026`).
    - Date display `[ 🗓 DD/MM/YYYY - DD/MM/YYYY ]`: Displays current day range (e.g. `01/11/2026 - 01/11/2026`). Clicking opens native date picker.
    - Right arrow `>`: Navigates to the next single day (e.g. `02/11/2026 - 02/11/2026`).
  - Filter dropdown: `[ Filter ▾ ]` with active `✓ Show by Day` mode.
- **Attendance Table with Sort Indicators (`⬍`)**:
  - `[ ]` Checkbox (with Select All support)
  - `No.`
  - `Date ⬍`: Formatted as `Nov 1, 2026` with day tag `Sun` (or `Oct 31, 2026` with `Sat`).
  - `Employee ⬍`: Small avatar + Name + Code (`Chea Chankak..` / `3978`).
  - `Schedules ⬍`:
    - **Saturday Half Day (`FP - Shift 1 - 8:00AM - 12:00PM (Scan Breaks)`)**:
      - `[ 08:00 AM - 12:00 PM ]` (teal `#00a896`)
      - `[ 4.00 Hours ]` (cyan `#06b6d4`)
      - Default punch times for adjustment: `08:00` - `12:00` (8:00 AM to 12:00 PM)
    - **Weekday Full Day (`FP - Shift 1 - 8:00AM - 5:00PM (Scan Breaks)`)**:
      - `[ 08:00 AM - 12:00 PM ]` (coral `#eb5757`)
      - `[ 01:00 PM - 05:00 PM ]` (coral `#eb5757`)
      - `[ 8.00 Hours ]` (coral `#eb5757`)
      - Default punch times for adjustment: `08:00` - `17:00` (8:00 AM to 5:00 PM)
  - `Clock In-Out ⬍`:
    - Line 1: Real biometric punch times `${clock_in} - ${clock_out}` (e.g. `08:02 - 12:09` or `07:56 - N/A`). If no punches logged: `N/A - N/A`.
    - Line 2: Break/second session indicator `N/A - N/A`.
  - When selected and added to the adjustment table:
    - Retains actual `clock_in` if logged; if missing, defaults to `08:00`.
    - Retains actual `clock_out` if logged; if missing, defaults to `12:00` (Saturday) or `17:00` (Weekdays).

#### 6. Submission & Synchronization
- Clicking **`[ Save ]`** persists the adjustment rows to the `time_requests` table and returns to the Time Requests list with toast notification.

---

## 5. Components & Architecture Directory

| File Path | Role & Purpose |
| :--- | :--- |
| `client/src/features/time-attendance/attendance/services/timeRequestService.ts` | Supabase client queries, Option B sync, self-approval guards. |
| `client/src/features/time-attendance/attendance/components/AttendanceHeader.tsx` | Dynamic header with Corarl HR-styled dropdown actions & badges. |
| `client/src/features/time-attendance/attendance/components/time-requests/TimeRequestsTableView.tsx` | Request list with search, date/status/employee filters, and approval actions. |
| `client/src/features/time-attendance/attendance/components/time-requests/TimeRequestListFilters.tsx` | Date presets and custom ranges, multi-select statuses, and available employee metadata filters with Apply/Cancel. |
| `client/src/features/time-attendance/attendance/components/time-requests/timeRequestFilters.ts` | Inclusive adjustment-date filtering and combined search, status, and employee filtering. |
| `client/src/features/time-attendance/attendance/components/time-requests/CreateTimeRequestForView.tsx` | Shared creation form: self mode fixes the target to the linked employee; for-employee mode provides selection. |
| `client/src/features/time-attendance/attendance/components/time-requests/CreateTimeRequestModal.tsx` | Alternative modal form with supervisor resolution and punch presets. |
| `client/src/features/time-attendance/attendance/components/time-requests/RejectTimeRequestModal.tsx` | Rejection dialog with mandatory reason tracking. |
| `client/src/features/time-attendance/attendance/page.tsx` | Routes `records`, `time-requests`, `request` (self), and `request-for`; creation audit records use the authenticated user ID. |

---

## 6. Service API Methods Reference

### Time Request list filters
- **Date** filters the adjustment date: All Date, Today, This week, Last week, This month, Last month, This year, Last year, or a validated custom range. Presets use the company timezone (Asia/Phnom_Penh); weeks start on Sunday, matching Attendance Logs.
- **Status** supports Pending, Approved, and Rejected. Cancelled is available when cancelled requests exist. Reference-only Recorded and Voided statuses are not introduced.
- **Filter** shows Site, Department, Designation, and Employee Type only where the loaded requests contain those employee values. Designation uses `role`, falling back to `position`; Employee Type uses `employment_type`.
- Search, date, status, and employee filters combine. Multiple values within one employee category match any selected value; different categories must all match. Menu changes take effect on Apply; Cancel, Escape, and outside clicks discard drafts.

### `fetchTimeRequests(filters?: { branchId?, employeeId?, status? })`
Fetches time requests with relations joined (`employees:first_name,last_name,avatar_url,employee_code` and `approvers:first_name,last_name`).

### `createTimeRequest(payload: CreateTimeRequestPayload)`
Creates a new record with status `pending`.

### `approveTimeRequest({ request, approverEmployeeId, approverName, actorRole })`
1. Validates that `approverEmployeeId !== request.employee_id` (**anti-self-approval rule**).
2. Updates `time_requests` status to `approved`, stamps `approved_at = now()`.
3. Checks for existing attendance record on `(employee_id, date)`.
4. If found: updates `clock_in` / `clock_out`, appends `[Time Request] ${reason}` to `notes`.
5. If absent: inserts a new `attendance_records` row with the requested punch times and notes tag.

### `rejectTimeRequest({ requestId, approverEmployeeId, rejectionReason, approverName, actorRole })`
Updates status to `rejected` and stores `rejection_reason`.

---

## 7. Build & Quality Verification
- **TypeScript Checking**: `npx tsc --noEmit` passed across both client and server with 0 errors.
- **Production Bundle**: `npm --prefix client run build` built successfully in 58.07s transforming 2,993 modules.
- **Git Cleanliness**: Build artifacts (`out/`) added to `.gitignore` and untracked from Git.
