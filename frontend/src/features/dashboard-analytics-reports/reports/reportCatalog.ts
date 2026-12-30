/**
 * The one list of reports. The cards page, the viewer's report menu and the
 * permission check are all generated from it.
 *
 * `requires` lists modules needed in addition to `reports`. The server enforces the
 * same ones in analytics.controller.ts, so keep the two in step.
 * A report marked `ready` also needs a data fetcher in hooks/useReportFetcher.ts.
 */
export type ReportFilter = "date" | "employee" | "status";

export interface ReportDefinition {
  key: string;
  group: string;
  title: string;
  description: string;
  filters: readonly ReportFilter[];
  requires: readonly string[];
  ready: boolean;
  /** Position and styling in the viewer's report menu. */
  menuOrder?: number;
  icon?: string;
  color?: string;
}

/** Groups in page order. A slug lets a sidebar link open one group: /reports?group=attendance. */
export const REPORT_GROUPS = [
  { name: "Core HR", slug: "core-hr" },
  { name: "Attendance", slug: "attendance" },
  { name: "Leave", slug: "leave" },
  { name: "Payroll & Finance", slug: "payroll-finance" },
  { name: "Recruitment & Onboarding", slug: "recruitment" },
  { name: "Operations", slug: "operations" },
] as const;

const ALL: readonly ReportFilter[] = ["date", "employee", "status"];
const NO_EMPLOYEE: readonly ReportFilter[] = ["date", "status"];
const planned = (group: string, key: string, title: string, description: string): ReportDefinition =>
  ({ key, group, title, description, filters: [], requires: [], ready: false });

export const REPORTS: readonly ReportDefinition[] = [
  { key: "headcount", group: "Core HR", title: "Headcount Report", description: "Employee distribution by branch and department", filters: ["employee", "status"], requires: [], ready: true, menuOrder: 6, icon: "ri-team-line", color: "bg-sky-50 text-sky-700 border-sky-200" },
  planned("Core HR", "employee-masterlist", "Employee Masterlist", "All employee records with contact details and status."),
  planned("Core HR", "contract-expiration", "Contract Expiration Report", "Contracts ending within a date range."),
  planned("Core HR", "turnover", "Turnover Report", "Joins, exits and transfers per month."),

  { key: "attendance", group: "Attendance", title: "Attendance Records", description: "Daily check-in / check-out logs, hours worked, tardiness and absences", filters: ALL, requires: [], ready: true, menuOrder: 3, icon: "ri-user-follow-line", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { key: "attendance-summary", group: "Attendance", title: "Attendance Summary", description: "Per-employee attendance rate, logged hours and punctuality scores", filters: ALL, requires: [], ready: true, menuOrder: 4, icon: "ri-pie-chart-line", color: "bg-purple-50 text-purple-700 border-purple-200" },
  { key: "shifts", group: "Attendance", title: "Attendance Schedules", description: "Shift rosters, employee allocations, and scheduled hours", filters: ALL, requires: [], ready: true, menuOrder: 2, icon: "ri-time-line", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "daily-logs", group: "Attendance", title: "Daily Work Logs", description: "Every employee's daily work entries — what they worked on, when", filters: ALL, requires: [], ready: true, menuOrder: 11, icon: "ri-file-list-2-line", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },

  { key: "leave", group: "Leave", title: "Leave Summary", description: "All leave requests by employee, type, and status", filters: ALL, requires: [], ready: true, menuOrder: 1, icon: "ri-calendar-event-line", color: "bg-amber-50 text-amber-700 border-amber-200" },
  planned("Leave", "leave-balance", "Leave Balance Report", "Entitled, used and remaining days per employee."),

  { key: "payroll", group: "Payroll & Finance", title: "Payroll Report", description: "Salary, bonuses, deductions and net pay records", filters: ALL, requires: ["payroll"], ready: true, menuOrder: 5, icon: "ri-money-dollar-circle-line", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { key: "expenses", group: "Payroll & Finance", title: "Expense Report", description: "All expense records with approval status", filters: NO_EMPLOYEE, requires: ["finance"], ready: true, menuOrder: 7, icon: "ri-bank-line", color: "bg-teal-50 text-teal-700 border-teal-200" },

  { key: "hire", group: "Recruitment & Onboarding", title: "Hire Pipeline", description: "Candidate pipeline and hiring funnel stages", filters: NO_EMPLOYEE, requires: ["hire"], ready: true, menuOrder: 8, icon: "ri-briefcase-line", color: "bg-violet-50 text-violet-700 border-violet-200" },
  { key: "onboarding", group: "Recruitment & Onboarding", title: "Onboarding Journeys", description: "New hire onboarding progression, active stages, and verification status", filters: ALL, requires: [], ready: true, menuOrder: 9, icon: "ri-user-star-line", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "onboarding-tasks", group: "Recruitment & Onboarding", title: "Onboarding Checklist", description: "All onboarding task assignments, deadlines, category breakdown & completion audit", filters: ALL, requires: [], ready: true, menuOrder: 10, icon: "ri-checkbox-multiple-line", color: "bg-cyan-50 text-cyan-700 border-cyan-200" },

  { key: "meeting-rooms", group: "Operations", title: "Meeting Room Bookings", description: "All meeting room booking records, status, and host details", filters: ALL, requires: ["meeting-rooms"], ready: true, menuOrder: 12, icon: "ri-community-line", color: "bg-rose-50 text-rose-700 border-rose-200" },
  planned("Operations", "it-assets", "IT Asset Report", "Assets by status and assigned employee."),
  planned("Operations", "training", "Training Report", "Course enrollments, due dates and completion."),
  planned("Operations", "missions", "Mission Report", "Missions and working outside by date range."),
];

type Can = (module: string) => boolean;

export function canSeeReport(report: ReportDefinition, can: Can) {
  return can("reports") && report.requires.every(can);
}

/** The report `?module=` may open, or undefined when the cards page should show instead. */
export function openableReport(key: string | null, can: Can) {
  return REPORTS.find((report) => report.key === key && report.ready && canSeeReport(report, can));
}

/** Groups with the cards this user may see; empty groups are left out. */
export function visibleGroups(can: Can, slug: string | null = null) {
  const chosen = REPORT_GROUPS.filter((group) => group.slug === slug);
  return (chosen.length ? chosen : REPORT_GROUPS)
    .map(({ name }) => ({ name, reports: REPORTS.filter((report) => report.group === name && canSeeReport(report, can)) }))
    .filter((group) => group.reports.length);
}
