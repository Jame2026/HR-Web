import type { ModuleConfig } from "./types";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

const formatEmailOrPhone = (email?: string | null) => {
  if (!email) return "";
  return isPhoneSyntheticEmail(email) ? syntheticEmailToPhone(email) : email;
};

export const EXTENDED_MODULES: ModuleConfig[] = [
  {
    table: "training_courses",
    name: "Training Courses",
    icon: "ri-graduation-cap-line",
    label: (r) => r.title,
    detail: (r) => `Course · ${r.category}`,
  },
  {
    table: "training_enrollments",
    name: "Training Enrollments",
    icon: "ri-bookmark-line",
    label: (r) => `${r.training_courses?.title || "Training"} · ${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.trim(),
    detail: (r) => `Enrollment · ${r.status}`,
  },
  {
    table: "room_bookings",
    name: "Room Bookings",
    icon: "ri-door-open-line",
    label: (r) => r.title,
    detail: (r) => `Room Booking · ${r.date}`,
  },
  {
    table: "onboarding_requests",
    name: "Onboarding Requests",
    icon: "ri-user-star-line",
    label: (r) => `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.trim() || "Candidate",
    detail: (r) => `Onboarding · stage ${r.stage}`,
  },
  {
    table: "onboarding_checklist_tasks",
    name: "Onboarding Checklist",
    icon: "ri-task-line",
    label: (r) => r.task_name,
    detail: (r) => `Checklist Task · ${r.category}`,
  },
  {
    table: "employees",
    name: "Employees",
    icon: "ri-team-line",
    label: (r) => formatKhmerFullName(r),
    detail: (r) => `${r.role || "Employee"} · ${r.department || "No department"}${r.email ? ` · ${formatEmailOrPhone(r.email)}` : ""}`,
  },
  {
    table: "onboarding_documents",
    name: "Onboarding Documents",
    icon: "ri-file-text-line",
    label: (r) => r.document_name,
    detail: (r) => `Onboarding document · ${r.document_type || "General"}`,
  },
  {
    table: "attendance_records",
    name: "Attendance Records",
    icon: "ri-fingerprint-line",
    label: (r) => `${r.employees?.last_name || "employee"} ${r.employees?.first_name || "Unknown"} · ${r.date}`,
    detail: (r) => `Attendance · ${r.status}`,
  },
  {
    table: "user_role_assignments",
    name: "User Roles & Accounts",
    icon: "ri-user-settings-line",
    label: (r) => {
      const contact = formatEmailOrPhone(r.email);
      return r.display_name ? `${r.display_name} (${contact})` : contact;
    },
    detail: (r) => `User Account · ${r.app_roles?.name || "No role"}`,
  },
  {
    table: "shifts",
    name: "Shifts",
    icon: "ri-time-line",
    label: (r) => `${r.name} (${r.shift_date})`,
    detail: (r) => `Shift · ${r.start_time} - ${r.end_time} · ${r.department}`,
  },
  {
    table: "shift_assignments",
    name: "Shift Assignments",
    icon: "ri-calendar-schedule-line",
    label: (r) => `${r.employees?.last_name || "?"} ${r.employees?.first_name || "?"}`,
    detail: (r) => `Shift Assignment · ${r.status}`,
  },
  {
    table: "leave_requests",
    name: "Leave Requests",
    icon: "ri-calendar-event-line",
    label: (r) => `${r.employees?.last_name || ""} ${r.employees?.first_name || ""} (${r.leave_type})`,
    detail: (r) => `Leave · ${r.start_date} to ${r.end_date} (${r.days} days)`,
  },
  {
    table: "missions",
    name: "Missions",
    icon: "ri-briefcase-4-line",
    label: (r) => {
      const employee = r.employees_missions_employee_idToemployees;
      const name = `${employee?.last_name || ""} ${employee?.first_name || ""}`.trim();
      return `${name || "Employee"} (${r.title || "Mission"})`;
    },
    detail: (r) => {
      const from = String(r.from_date || "").slice(0, 10);
      const to = String(r.to_date || "").slice(0, 10);
      return `Mission · ${r.mission_type || ""} · ${from === to ? from : `${from} to ${to}`} · Status: ${r.status || ""}`;
    },
  },
  {
    table: "work_logs",
    name: "Daily Work Logs",
    icon: "ri-file-list-3-line",
    label: (r) => r.activity,
    detail: (r) => `Work Log · ${r.log_date}`,
  },
  {
    table: "password_reset_requests",
    name: "Password Resets",
    icon: "ri-lock-password-line",
    label: (r) => formatEmailOrPhone(r.email),
    detail: (r) => `Password Reset · ${r.status} · requested ${r.requested_at ? new Date(r.requested_at).toLocaleString() : "—"}`,
  },
  {
    table: "offer_letters",
    name: "Offer Letters",
    icon: "ri-mail-check-line",
    label: (r) => `${r.offer_number || "Offer"} — ${r.candidate_name || "Candidate"}`,
    detail: (r) => `Offer Letter · ${r.job_title || ""} (${r.department || ""}) · Status: ${r.status || ""}`,
  },
  {
    table: "hiring_requests",
    name: "Hiring Requisitions",
    icon: "ri-user-search-line",
    label: (r) => `${r.requisition_id || "REQ"} · ${r.title}`,
    detail: (r) => `${r.department} · ${r.status}`,
  },
];
