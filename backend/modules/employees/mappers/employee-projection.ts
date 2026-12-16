export const BASIC_EMPLOYEE_FIELDS = [
  'id', 'first_name', 'last_name', 'display_name', 'full_name', 'kh_name', 'foreign_name', 'title',
  'email', 'role', 'department', 'division', 'position', 'site', 'branch_id', 'status', 'hiring_status', 'avatar_url',
  'reports_to', 'line_manager', 'head_of_department', 'head_of_department_id', 'leave_approval_condition',
  'employee_code', 'biometric_user_id', 'code_bu', 'bu_full_name', 'handle_bu',
  'employment_type', 'employee_level', 'contract_type', 'default_work_location_id', 'working_location',
  'join_date', 'start_date', 'annual_leave_days', 'gender', 'nationality', 'shift_id', 'created_at', 'deleted_at',
  'branches', 'work_locations',
] as const;

const BASIC = new Set<string>(BASIC_EMPLOYEE_FIELDS);
const DATE_ONLY = new Set(['join_date', 'start_date', 'date_of_birth', 'fdc_end_date', 'contract_effective_date', 'contract_end_date', 'nssf_joining_date']);

export function projectEmployee<T extends Record<string, unknown>>(row: T, full: boolean): Partial<T> {
  const entries = Object.entries(row)
    .filter(([key]) => full || BASIC.has(key))
    .map(([key, value]) => [key, DATE_ONLY.has(key) && value instanceof Date ? value.toISOString().slice(0, 10) : value]);
  return Object.fromEntries(entries) as Partial<T>;
}

export function projectDirectoryEmployee<T extends Record<string, unknown> & { employee_movements?: unknown }>(row: T, full: boolean) {
  const { employee_movements: _movements, ...employee } = row;
  return projectEmployee(employee, full);
}
