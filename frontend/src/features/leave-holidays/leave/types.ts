export interface LeaveExportApprovalEntry {
  name: string;
  status: string;
  requestedDate: string | null;
  actionDate: string | null;
  reason: string;
}

export interface LeaveExportApprovalTrail {
  supervisor: LeaveExportApprovalEntry[];
  departmentHead: LeaveExportApprovalEntry[];
  cc: LeaveExportApprovalEntry[];
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  period?: "daily" | "half" | "hourly";
  start_minute?: number | null;
  end_minute?: number | null;
  status: string;
  reason: string | null;
  remark?: string | null;
  attachment_url?: string | null;
  category_law?: string | null;
  approved_by?: string | null;
  /** Who decided the request, newest first. Empty for bulk approvals, which record no event. */
  approvers?: Array<{ id: string; name: string; action: string; note?: string | null; at: string }> | null;
  /** Who recorded the leave directly (status "recorded"), from the leave list. */
  recorded_by?: string | null;
  managed_by_global_approval?: boolean;
  approval_instance_id?: string | null;
  approval_approver_names?: string[];
  approval_waiting_names?: string[];
  approval_decision_version?: number;
  created_at: string;
  employees?: {
    first_name: string;
    last_name: string;
    display_name?: string | null;
    full_name?: string | null;
    role: string;
    position?: string | null;
    division?: string | null;
    department: string;
    avatar_url?: string | null;
    email?: string;
    employee_code?: string | null;
    biometric_user_id?: string | null;
    branch_id?: string | null;
    code_bu?: string | null;
    branches?: { name?: string | null } | null;
    reports_to?: string | null;
    head_of_department?: string | null;
    head_of_department_id?: string | null;
    leave_approval_condition?: "OR" | "AND" | string | null;
  } | null;
}

export interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  gender?: string | null;
  role: string;
  department: string;
  annual_leave_days?: number;
  last_working_day?: string | null;
  avatar_url?: string | null;
  email?: string;
  phone?: string | null;
  branch_id?: string;
  reports_to?: string | null;
  line_manager?: string | null;
  supervisor?: string | null;
  head_of_department?: string | null;
  head_of_department_id?: string | null;
  leave_approval_condition?: "OR" | "AND" | string | null;
  employee_id?: string | null;
  employee_code?: string | null;
  biometric_user_id?: string | null;
  position?: string | null;
  employee_level?: string | null;
  division?: string | null;
  site?: string | null;
  bu_full_name?: string | null;
  code_bu?: string | null;
  join_date?: string | null;
  start_date?: string | null;
  employment_type?: string | null;
  contract_type?: string | null;
  status?: string | null;
  hiring_status?: string | null;
  al_confirmed_at?: string | null;
  nationality?: string | null;
  salary?: string | number | null;
  base_salary?: string | number | null;
  rate?: string | number | null;
  branches?: {
    id?: string;
    name?: string;
    location?: string | null;
  } | any;
}

import type { LeaveTypePolicyConfig } from "./services/leaveSettingsService";

export interface LeaveTypePolicy {
  type: string;
  name?: string;
  default_days: number | null;
  is_unpaid?: boolean;
  rate?: number;
  excluded_contract_types?: string[];
  policy_config?: LeaveTypePolicyConfig;
}

export interface LeaveFormData {
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  annual_period?: "daily" | "half";
  /** "hh:mm AM|PM", used to record which half of the shift a half-shift leave covers. */
  annual_start_time?: string;
  annual_end_time?: string;
  reason: string;
  remark: string;
  category_law?: string;
  attachment_url?: string | null;
  attachment_file?: File | null;
  attachment_files?: File[];
  attachment_urls?: string[];
  approval_condition?: "OR" | "AND";
}

export interface LeaveTypeBalanceStats {
  balance: number | string;
  used: number;
  available: number | string;
  pending: number;
  /** Annual leave carried from last year, already included in balance and available. */
  carriedForward?: number;
  isUnpaid?: boolean;
}

export interface LeaveStats {
  pending: number;
  approved: number;
  rejected: number;
  totalApprovedDays: number;
  onLeaveToday: number;
  myAnnualRemaining: number;
  myAnnualEntitlement: number;
  myAnnualUsed: number;
  myAnnualPending: number;
}
