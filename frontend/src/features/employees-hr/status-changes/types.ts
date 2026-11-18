import type { EmployeeRateItem } from "@/features/employees-hr/employees/types";

export type MovementType =
  | "probation"
  | "pass_probation"
  | "transfer"
  | "promote"
  | "demote"
  | "salary_adjustment"
  | "change_contract";

export interface EmployeeMovement {
  id: string;
  employee_id: string;
  movement_type: MovementType;
  title: string;
  effective_date: string;
  previous_values: Record<string, any>;
  new_values: Record<string, any>;
  remarks?: string | null;
  document_url?: string | null;
  document_name?: string | null;
  branch_id?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at?: string | null;
  application_status?: "pending" | "applied" | "blocked" | null;
  application_error?: string | null;
  applied_at?: string | null;
  employees?: {
    id: string;
    first_name: string;
    last_name: string;
    role?: string | null;
    department?: string | null;
    avatar_url?: string | null;
    branch_id?: string | null;
    branches?: { name: string } | null;
    work_locations?: { name: string } | null;
  } | null;
}

export interface MovementTypeConfig {
  type: MovementType;
  label: string;
  shortLabel: string;
  icon: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  accentColor: string;
  description: string;
}

export interface MovementFormData {
  employee_id: string;
  movement_type: MovementType;
  effective_date: string;
  remarks: string;
  contract_remark?: string | null;
  salary_after_currency?: string | null;
  document_file?: File | null;

  // Unified Information Structure fields
  title?: string | null;
  bu?: string | null;
  bu_full_name?: string | null;
  site?: string | null;
  division?: string | null;
  department?: string | null;
  designation?: string | null;
  position?: string | null;
  supervisor?: string | null;
  head_of_department?: string | null;
  head_of_department_id?: string | null;
  salary?: number | null;
  salary_type?: string | null;
  contract_rate_type?: string | null;
  salary_freq?: string | null;
  salary_after?: number | null;
  salary_after_freq?: string | null;
  rate_items?: EmployeeRateItem[];
  employee_type?: string | null;
  employee_level?: string | null;

  // Contextual type fields
  // 1. Probation
  probation_months?: number | null;
  probation_end_date?: string | null;

  // 2. Pass Probation
  rating?: string | null;
  confirmed_role?: string | null;

  // 3. Transfer
  target_branch_id?: string | null;
  target_work_location_id?: string | null;
  target_department?: string | null;
  target_reports_to?: string | null;

  // 4. Promote
  new_role?: string | null;
  new_grade?: string | null;
  salary_increase?: number | null;

  // 5. Demote
  demote_new_role?: string | null;
  demote_reason?: string | null;

  // 6. Salary Adjustment
  current_salary?: number | null;
  new_salary?: number | null;
  currency?: string | null;
  adjustment_type?: string | null;

  // 7. Change Contract
  contract_type?: string | null;
  contract_start_date?: string | null;
  contract_end_date?: string | null;
}
