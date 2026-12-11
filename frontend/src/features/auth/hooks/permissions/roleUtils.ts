import type { UserRole } from "./types";

export function toUserRole(data: any): UserRole | null {
  if (!data?.app_roles) return null;
  const r = data.app_roles as any;
  let localScopes: Record<string, any> = {};
  try {
    const raw = localStorage.getItem("hrm_role_custom_scopes");
    const parsed = raw ? JSON.parse(raw) : null;
    localScopes = (parsed && typeof parsed === "object" ? parsed[r.id] : {}) || {};
  } catch {
    localScopes = {};
  }

  let category = r.category || null;
  if (!category) {
    try {
      const categoryMap = JSON.parse(localStorage.getItem("hrm_role_category_map") || "{}");
      category = categoryMap[r.id] || null;
    } catch {
      // The server category remains the source of truth when available.
    }
  }

  return {
    id: r.id,
    name: r.name,
    category,
    branch_id: r.branch_id ?? null,
    description: r.description,
    color: r.color,
    is_admin: r.is_admin,
    allowed_modules: r.allowed_modules || [],
    employees_manage: !!r.employees_manage,
    self_service_all_employees: !!r.self_service_all_employees,
    leave_view_all_employees: !!r.leave_view_all_employees,
    leave_manager_endorse: !!(r.leave_manager_endorse ?? localScopes.leave_manager_endorse),
    leave_bu_admin_endorse: !!(r.leave_bu_admin_endorse ?? localScopes.leave_bu_admin_endorse),
    leave_approve: !!r.leave_approve,
    payroll_view_all_employees: !!r.payroll_view_all_employees,
    attendance_view_all_employees: !!r.attendance_view_all_employees,
    performance_view_all_employees: !!r.performance_view_all_employees,
    disciplinary_view_all_employees: !!r.disciplinary_view_all_employees,
    leave_view_own_branch: !!r.leave_view_own_branch,
    attendance_view_own_branch: !!r.attendance_view_own_branch,
    performance_view_own_branch: !!r.performance_view_own_branch,
    disciplinary_view_own_branch: !!r.disciplinary_view_own_branch,
    meeting_rooms_approve: !!r.meeting_rooms_approve,
    attendance_notify: !!r.attendance_notify,
    attendance_late_reason: !!(r.attendance_late_reason ?? true),
    attendance_early_reason: !!(r.attendance_early_reason ?? true),
    exit_manage_settings: !!(r.exit_manage_settings ?? localScopes.exit_manage_settings),
    hiring_requests_branch_approve: !!(r.hiring_requests_branch_approve ?? localScopes.hiring_requests_branch_approve),
    hiring_requests_hr_review: !!(r.hiring_requests_hr_review ?? localScopes.hiring_requests_hr_review),
    hiring_requests_hr_admin_approve: !!(r.hiring_requests_hr_admin_approve ?? localScopes.hiring_requests_hr_admin_approve),
    hiring_requests_chairman_approve: !!(r.hiring_requests_chairman_approve ?? localScopes.hiring_requests_chairman_approve),
    candidate_approval_ceo_sign: !!(r.candidate_approval_ceo_sign ?? localScopes.candidate_approval_ceo_sign),
    candidate_approval_hr_sign: !!(r.candidate_approval_hr_sign ?? localScopes.candidate_approval_hr_sign),
    candidate_approval_director_sign: !!(r.candidate_approval_director_sign ?? localScopes.candidate_approval_director_sign),
    candidate_approval_chairwoman_sign: !!(r.candidate_approval_chairwoman_sign ?? localScopes.candidate_approval_chairwoman_sign),
    candidates_manage: !!(r.candidates_manage ?? localScopes.candidates_manage),
  };
}
