/**
 * Directory fields any signed-in user may see for any employee (lookups, approvers, schedules).
 * Everything else (salary, bank, national ID, tax/NSSF, addresses, phones, family, documents, …)
 * is returned only when the caller has 'employees' access to that record or it is their own.
 * Allowlist on purpose: a new column stays hidden until it is added here.
 */
export const BASIC_EMPLOYEE_FIELDS = [
  'id', 'first_name', 'last_name', 'display_name', 'full_name', 'kh_name', 'foreign_name', 'title',
  'email', 'role', 'department', 'division', 'position', 'site', 'branch_id', 'status', 'avatar_url',
  'reports_to', 'line_manager', 'employee_code', 'biometric_user_id', 'code_bu', 'bu_full_name', 'handle_bu',
  'employment_type', 'employee_level', 'contract_type', 'default_work_location_id', 'working_location',
  'join_date', 'start_date', 'annual_leave_days', 'gender', 'nationality', 'shift_id', 'created_at', 'deleted_at',
  // Relations included by directory queries.
  'branches', 'work_locations',
] as const;

const BASIC = new Set<string>(BASIC_EMPLOYEE_FIELDS);

export function projectEmployee<T extends Record<string, unknown>>(row: T, full: boolean): Partial<T> {
  if (full) return row;
  return Object.fromEntries(Object.entries(row).filter(([key]) => BASIC.has(key))) as Partial<T>;
}
