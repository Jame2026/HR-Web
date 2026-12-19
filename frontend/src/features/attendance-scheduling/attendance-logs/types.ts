import type { ExportApprovals } from "@/shared/lib/approvalExport";
export interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  department: string;
  division?: string | null;
  role: string;
  position?: string | null;
  employee_level?: string | null;
  avatar_url: string | null;
  branch_id?: string | null;
  branches?: { id: string; name: string } | null;
  default_work_location_id?: string | null;
  employee_code?: string | null;
  biometric_user_id?: string | null;
  basic_salary?: number | string | null;
  contract_rate?: number | string | null;
  contract_rate_currency?: string | null;
  contract_rate_frequency?: string | null;
  tax_method?: string | null;
  contract_type?: string | null;
  employment_type?: string | null;
  site?: string | null;
  status?: string | null;
  join_date?: string | null;
  reports_to?: string | null;
  line_manager?: string | null;
  bu_full_name?: string | null;
  code_bu?: string | null;
  head_of_department?: string | null;
  head_of_department_id?: string | null;
  start_date?: string | null;
}

export interface BiometricDevice {
  id: string;
  branch_id: string | null;
  work_location_id: string | null;
  device_name: string;
  device_serial?: string;
  status?: string;
}

export interface WorkLocation {
  id: string;
  branch_id: string;
  name: string;
  description?: string | null;
  is_default: boolean;
  work_start_time?: string | null;
  work_end_time?: string | null;
  break_start_time?: string | null;
  break_end_time?: string | null;
  is_four_punch_enabled?: boolean;
}

export interface AttendanceRecord {
  id: number | string;
  employee_id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  clock_in_latitude?: number | null;
  clock_in_longitude?: number | null;
  clock_out_latitude?: number | null;
  clock_out_longitude?: number | null;
  break_out?: string | null;
  break_in?: string | null;
  hours_worked?: number | null;
  status: "ontime" | "present" | "absent" | "late" | "half_day" | "remote" | "holiday" | "early" | "scheduled" | "working" | "leave";
  late_minutes: number;
  /** The employee is exempt from late enforcement: never flagged, never asked for a reason. */
  late_exempt?: boolean;
  early_leave_minutes?: number | null;
  notes: string | null;
  /** Reason typed on the same-day Working Outside session; the attendance notes never carry it. */
  workingOutsideReason?: string | null;
  work_location_id?: string | null;
  work_location?: { id: string; name: string; is_four_punch_enabled?: boolean } | null;
  employees?: Employee;
  shift_name?: string | null;
  /** Leave covering this day, from the attendance API. Null on a normal working day. */
  leave?: {
    id: string;
    typeCode: string;
    typeName: string;
    reason?: string | null;
    color: string;
    status: "approved" | "pending";
    portion: "FULL" | "AM" | "PM";
  } | null;
}

export interface AttendanceScheduleShift {
  id: string;
  name: string;
  code: string | null;
  notes: string | null;
  start_time: string | null;
  end_time: string | null;
  color: string | null;
  required_hours: number | null;
  late_grace_minutes: number | null;
  early_leave_grace_minutes: number | null;
  time_table?: unknown;
  is_overnight?: boolean | null;
}

export interface AttendanceScheduleOverride {
  employee_id: string;
  date: string;
  state: "shift" | "off" | "clear";
  shift_id: string | null;
  shift?: AttendanceScheduleShift | null;
}

export interface NewRecordForm {
  employee_id: string;
  date: string;
  clock_in: string;
  clock_out: string;
  break_out?: string;
  break_in?: string;
  status: string;
  late_minutes: number;
  notes: string;
  work_location_id: string;
}

export type AttendanceTabKey = "records" | "live" | "matrix" | "summary";
export type ViewMode = "table" | "cards";
export type DatePreset =
  | "all"
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "this_year"
  | "last_year"
  | "single"
  | "range"
  | "single_date"
  | "custom_range";

export interface EmployeeSummaryItem extends Employee {
  present: number;
  late: number;
  absent: number;
  remote: number;
  totalHours: number;
  totalLateMinutes: number;
  totalDays: number;
  attendanceRate: number;
  lastSeen: string;
  rosterRecord?: AttendanceRecord;
}

export interface MatrixDay {
  dayNum: number;
  dateStr: string;
  dayName: string;
  isWeekend: boolean;
  isHoliday?: boolean;
  holidayName?: string;
  holidayLocalName?: string | null;
}

export interface TimeRequest {
  supervisor_name?: string | null;
  department_head_name?: string | null;
  original_punches?: { in: string | null; out: string | null } | null;
  direct_approver_role?: "supervisor" | "department_head" | null;
  decision_remark?: string | null;
  export_approvals?: ExportApprovals;
  approval_instance_id?: string | null;
  approval_decision_version?: number;
  can_view_approval?: boolean;
  /** Flow requests: current step's approvers while pending, otherwise everyone who decided. */
  approval_approver_names?: string[];
  id: string;
  employee_id: string;
  branch_id?: string | null;
  approver_id?: string | null;
  date: string;
  request_type: "in" | "out" | "both";
  requested_time_in?: string | null;
  requested_time_out?: string | null;
  work_location_id?: string | null;
  reason: string;
  remark?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  status: "pending" | "approved" | "rejected" | "voided" | "cancelled" | "record";
  approved_by?: string | null;
  creator_name?: string | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  employees?: Employee | null;
  approvers?: Employee | null;
  branches?: { id: string; name: string } | null;
  work_locations?: { id: string; name: string } | null;
  requester_name?: string | null;
}

export interface CreateTimeRequestPayload {
  auto_approve?: boolean;
  employee_id: string;
  branch_id?: string | null;
  approver_id?: string | null;
  date: string;
  request_type: "in" | "out" | "both";
  requested_time_in?: string | null;
  requested_time_out?: string | null;
  work_location_id?: string | null;
  reason: string;
  remark?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_by?: string | null;
}
