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

/** Date-only columns are returned as YYYY-MM-DD, the format the client received from Supabase. */
const DATE_ONLY = new Set(['join_date', 'start_date', 'date_of_birth', 'fdc_end_date', 'contract_effective_date', 'contract_end_date', 'nssf_joining_date']);

export function projectEmployee<T extends Record<string, unknown>>(row: T, full: boolean): Partial<T> {
  const entries = Object.entries(row)
    .filter(([key]) => full || BASIC.has(key))
    .map(([key, value]) => [key, DATE_ONLY.has(key) && value instanceof Date ? value.toISOString().slice(0, 10) : value]);
  return Object.fromEntries(entries) as Partial<T>;
}

/**
 * Directory rows never carry movement data: the employee list shows the employee record only,
 * so a change status is not surfaced there at all.
 */
export function projectDirectoryEmployee<T extends Record<string, unknown> & { employee_movements?: unknown }>(row: T, full: boolean) {
  const { employee_movements: _movements, ...employee } = row;
  return projectEmployee(employee, full);
}
