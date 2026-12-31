import type { RoleFormState } from "../types";
import { ALL_MODULES } from "../modulesConfig";

export const DEFAULT_ROLE_NAMES = [
  "super admin",
  "admin",
  "chairwoman and chairman",
  "line manager",
  "employee",
];

export const isDefaultCanonicalRole = (role: { name?: string; is_admin?: boolean }) => {
  if (role.is_admin || (role.name || "").trim().toLowerCase() === "super admin") return true;
  return DEFAULT_ROLE_NAMES.includes((role.name || "").trim().toLowerCase());
};

export interface CategoryPreset {
  key: string;
  name: string;
  badge: string;
  color: string;
  is_admin: boolean;
  allowed_modules: string[];
  description: string;
  scopes: Partial<RoleFormState>;
}

export const CATEGORY_PRESETS: Record<string, CategoryPreset> = {
  super_admin: {
    key: "super_admin",
    name: "Super Admin",
    badge: "All Functions of System",
    color: "#253C7D",
    is_admin: true,
    allowed_modules: ALL_MODULES.map((m) => m.key),
    description: "Total authority across all system modules, configurations, salaries, and user accounts.",
    scopes: { attendance_late_reason: true, attendance_early_reason: true },
  },
  admin: {
    key: "admin",
    name: "Admin",
    badge: "All Functions (Except Salary)",
    color: "#7C3AED",
    is_admin: false,
    allowed_modules: ALL_MODULES.map((m) => m.key).filter((k) => k !== "payroll" && k !== "payroll-approval"),
    description: "Full operational administration across modules, excluding salary & payroll.",
    scopes: {
      employees_manage: true,
      meeting_rooms_approve: true,
      leave_approve: true,
      leave_view_all_employees: true,
      attendance_view_all_employees: true,
      performance_view_all_employees: true,
      disciplinary_view_all_employees: true,
      candidates_manage: false,
      payroll_view_all_employees: false,
      attendance_late_reason: true,
      attendance_early_reason: true,
    },
  },
  chairperson: {
    key: "chairperson",
    name: "Chairperson",
    badge: "All Functions (Except Edit)",
    color: "#D97706",
    is_admin: false,
    allowed_modules: ALL_MODULES.map((m) => m.key),
    description: "Executive board-level oversight. View-only access across all system functions (except edit).",
    scopes: {
      leave_view_all_employees: true,
      payroll_view_all_employees: true,
      attendance_view_all_employees: true,
      performance_view_all_employees: true,
      disciplinary_view_all_employees: true,
      hiring_requests_chairman_approve: true,
      hiring_requests_branch_approve: true,
      candidate_approval_chairwoman_sign: true,
      employees_manage: false,
      attendance_late_reason: true,
      attendance_early_reason: true,
    },
  },
  line_manager: {
    key: "line_manager",
    name: "Line Manager",
    badge: "Supervisory Scope (Except Salary & Edit)",
    color: "#0284C7",
    is_admin: false,
    allowed_modules: [
      "dashboard",
      "employees",
      "it-management",
      "attendance",
      "leave",
      "leave-calendar",
      "missions",
      "working-outside",
      "overtime",
      "time-requests",
      "performance",
      "training",
      "meeting-rooms",
      "announcements",
      "notifications",
      "documents",
      "self-service",
      "org-chart",
    ],
    description: "Supervisory role position for direct supervisees & department team attendance.",
    scopes: {
      leave_manager_endorse: true,
      employees_manage: false,
      payroll_view_all_employees: false,
      attendance_late_reason: true,
      attendance_early_reason: true,
    },
  },
  employee: {
    key: "employee",
    name: "Employee",
    badge: "Self-Service Only",
    color: "#059669",
    is_admin: false,
    allowed_modules: [
      "dashboard",
      "self-service",
      "attendance",
      "leave",
      "leave-calendar",
      "notifications",
      "announcements",
      "training",
      "meeting-rooms",
      "missions",
      "working-outside",
      "overtime",
      "time-requests",
    ],
    description: "Staff position with self-service access to personal profile, leaves, and attendance.",
    scopes: { attendance_late_reason: true, attendance_early_reason: true },
  },
};
