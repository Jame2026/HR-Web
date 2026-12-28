# Desktop HR Admin Dashboard

The company tier of /dashboard uses the shared HRM-OPS shell. The self-service tier and mobile shortcuts keep their existing behavior. Choose one business unit in the header. All-branch and site selections do not trigger a branch report.

## Data and permissions

- GET /settings/system reads timezone and default_currency. The application time zone is the fallback. Payroll amounts are omitted without a currency.
- GET /analytics/branch requires Analytics and record access to the selected branch. It returns active staff, jobs, leave requests and payroll along with other records. Only aggregates are retained in dashboard state. Because the existing response includes individual salary fields, this dashboard calls it only with Analytics, Payroll and salary visibility. Backend field-level restrictions are unverified. Other Analytics or Reports users get GET /analytics/report-headcount with active records for this branch. The dashboard counts active employees and departments and leaves unsupported fields blank.
- Total Employees counts active staff. The monthly badge and hires count active staff whose join date falls within the current month through today. The workforce percentage divides this count by active staff. Open positions count active job postings. Departments count distinct nonempty department names among active staff.
- Leave today counts distinct employees with approved or recorded requests covering today, including the start and end dates. Pending Approvals counts pending leave requests only. There is no verified combined queue for other modules.
- Payroll MTD sums paid net pay for the current payroll month, using the analytics service's branch filter. It requires both salary visibility and Payroll access. The service includes records linked by either the payroll branch or employee branch. It does not expose payment timestamps or individual currency codes.
- GET /analytics/attendance-records uses Reports or Analytics permission, branchId, recordStatus=active and dateFrom/dateTo. Daily and annual reads are separate so a failed year query cannot remove today's count. Present today counts distinct employees with present or late statuses from the existing analytics helpers. The chart counts attendance records by month, including explicit leave and absent statuses. Missing days are never inferred as absences. At the 10,000-row server limit the panel reports failure instead of displaying a partial total. A monthly aggregate or paginated report is needed for larger branches.
- Refresh reads settings and up to three branch reports. A year change reloads only the annual attendance report. Reads have a 20-second deadline and are cancelled on scope change. Retry is manual. PDF and Excel use the Reports helpers with the displayed branch summary and selected attendance year. The PDF helper opens the browser print dialog.

## Missing contracts

The existing dashboard has no synchronization job or last-success timestamp. Sync Now is disabled and Refresh does not imply synchronization. Run Payroll links to the existing coming-soon route. Interview scheduling starts in the existing recruitment Interviews tab. No payroll or biometric synchronization is initiated here.

The headcount API supplies a current snapshot. Historical months remain blank. The turnover report loads individual employee history across permitted branches for one month at a time. It is not a scoped monthly summary. Leave usage needs approved range definitions and employee counts or percentages per range. The policy card needs a compliance definition, probation window and destination. These values remain unavailable.

## Verification

Run npm --prefix frontend test for the metric tests. Browser checks used isolated account, branch and API fixtures, including zero, empty, failed and slow responses. No live employee data or writes were used. The preview screenshots show test values only.
