export interface UserRole {
  id: number;
  name: string;
  category?: string | null;
  branch_id?: string | null;
  description: string;
  color: string;
  is_admin: boolean;
  allowed_modules: string[];
  employees_manage: boolean;
  self_service_all_employees: boolean;
  leave_view_all_employees: boolean;
  leave_manager_endorse?: boolean;
  leave_bu_admin_endorse?: boolean;
  leave_approve: boolean;
  payroll_view_all_employees: boolean;
  attendance_view_all_employees: boolean;
  performance_view_all_employees: boolean;
  disciplinary_view_all_employees: boolean;
  leave_view_own_branch: boolean;
  attendance_view_own_branch: boolean;
  performance_view_own_branch: boolean;
  disciplinary_view_own_branch: boolean;
  meeting_rooms_approve: boolean;
  attendance_notify: boolean;
  attendance_late_reason: boolean;
  attendance_early_reason: boolean;
  exit_manage_settings?: boolean;
  hiring_requests_branch_approve?: boolean;
  hiring_requests_hr_review?: boolean;
  hiring_requests_hr_admin_approve?: boolean;
  hiring_requests_chairman_approve?: boolean;
  candidate_approval_ceo_sign?: boolean;
  candidate_approval_hr_sign?: boolean;
  candidate_approval_director_sign?: boolean;
  candidate_approval_chairwoman_sign?: boolean;
  candidates_manage?: boolean;
}

export type RoleCategoryKey = "super_admin" | "admin" | "chairperson" | "line_manager" | "employee";

export interface UsePermissionsReturn {
  role: UserRole | null;
  loading: boolean;
  lookupFailed: boolean;
  can: (module: string) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isBranchAdmin: boolean;
  isChairperson: boolean;
  isLineManager: boolean;
  isEmployee: boolean;
  canEdit: boolean;
  isReadOnly: boolean;
  canViewSalary: boolean;
  roleCategory: RoleCategoryKey;
}
