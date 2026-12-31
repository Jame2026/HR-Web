import type { RoleFormState } from "../types";

/** Starting points for a new role. Each company reviews and edits one before saving. */
export interface RoleTemplate {
  name: string;
  category: "admin" | "chairperson" | "line_manager" | "employee";
  color: string;
  description: string;
  allowed_modules: string[];
  /** Permission switches to turn on; every other switch is turned off. */
  grants: (keyof RoleFormState)[];
}

const SELF_SERVICE = [
  "dashboard", "self-service", "attendance", "leave", "leave-calendar", "notifications",
  "announcements", "training", "meeting-rooms", "missions", "working-outside", "overtime", "time-requests",
];

const ATTENDANCE_REASONS: (keyof RoleFormState)[] = ["attendance_late_reason", "attendance_early_reason"];

const withSelfService = (...modules: string[]) => [...new Set([...SELF_SERVICE, ...modules])];

export const ROLE_TEMPLATES: RoleTemplate[] = [
  {
    name: "HR Manager",
    category: "admin",
    color: "#7C3AED",
    description: "Leads HR: employee records, hiring, leave and performance. No payroll or system settings.",
    allowed_modules: withSelfService(
      "employees", "change-statuses", "analytics", "onboarding", "onboarding-checklist", "hire", "offboard", "exit",
      "complaints", "org-chart", "performance", "time-requests", "shifts", "disciplinary", "documents", "reports",
    ),
    grants: [
      "employees_manage", "leave_approve", "hiring_requests_hr_review", "candidate_approval_hr_sign",
      "leave_view_all_employees", "attendance_view_all_employees", "performance_view_all_employees",
      "leave_view_own_branch", "attendance_view_own_branch", "performance_view_own_branch", ...ATTENDANCE_REASONS,
    ],
  },
  {
    name: "HR Staff",
    category: "admin",
    color: "#2563EB",
    description: "Daily HR work: records, onboarding, attendance and leave. No payroll.",
    allowed_modules: withSelfService(
      "employees", "onboarding", "onboarding-checklist", "time-requests", "shifts", "documents", "org-chart",
    ),
    grants: ["employees_manage", "leave_view_own_branch", "attendance_view_own_branch", ...ATTENDANCE_REASONS],
  },
  {
    name: "Payroll",
    category: "admin",
    color: "#0369A1",
    description: "Prepares payroll. Payroll approval belongs to a different role.",
    allowed_modules: withSelfService("payroll"),
    grants: ["payroll_view_all_employees", ...ATTENDANCE_REASONS],
  },
  {
    // The name matters: company account management currently recognises "Branch Admin" by name.
    name: "Branch Admin",
    category: "admin",
    color: "#EA580C",
    description: "Runs one company's daily operations. No payroll or system settings.",
    allowed_modules: withSelfService(
      "employees", "org-chart", "time-requests", "shifts", "terminal", "documents", "branches", "it-management", "reports",
    ),
    grants: [
      "employees_manage", "leave_approve", "meeting_rooms_approve", "hiring_requests_branch_approve",
      "leave_view_own_branch", "attendance_view_own_branch", "performance_view_own_branch", ...ATTENDANCE_REASONS,
    ],
  },
  {
    name: "CEO",
    category: "chairperson",
    color: "#D97706",
    description: "Final approvals and reports. No employee editing, role settings or payroll.",
    allowed_modules: withSelfService("analytics", "reports", "org-chart", "hire"),
    grants: [
      "hiring_requests_chairman_approve", "candidate_approval_chairwoman_sign", "leave_view_all_employees",
      "leave_view_own_branch",
      ...ATTENDANCE_REASONS,
    ],
  },
  {
    name: "Department Manager",
    category: "line_manager",
    color: "#0284C7",
    description: "Endorses team leave and reviews performance. No salaries or record editing.",
    allowed_modules: withSelfService("performance", "org-chart"),
    grants: ["leave_manager_endorse", ...ATTENDANCE_REASONS],
  },
  {
    name: "Employee",
    category: "employee",
    color: "#059669",
    description: "Self-service access to their own profile, leave and attendance.",
    allowed_modules: SELF_SERVICE,
    grants: [...ATTENDANCE_REASONS],
  },
];

/**
 * Fills the form from a template. `blank` clears every permission switch first, so nothing carries over
 * from an earlier choice; the chosen company and site are kept.
 */
export function applyRoleTemplate(form: RoleFormState, template: RoleTemplate, blank: RoleFormState): RoleFormState {
  return {
    ...blank,
    name: template.name,
    category: template.category,
    color: template.color,
    description: template.description,
    is_admin: false,
    allowed_modules: [...template.allowed_modules],
    branch_id: form.branch_id,
    branch_ids: form.branch_ids,
    work_location_id: form.work_location_id,
    ...Object.fromEntries(template.grants.map((key) => [key, true])),
  };
}
