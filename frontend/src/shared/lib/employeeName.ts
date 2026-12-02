/**
 * Utility functions for employee name formatting.
 *
 * Formats employee full names following the Khmer Identity Card standard:
 * [Last Name] [First Name]
 *
 * Example:
 * - Last Name: "Khoeurn", First Name: "Chem" -> "Khoeurn Chem"
 * - Last Name: "Chanheng", First Name: "Chhen" -> "Chanheng Chhen"
 */

export function formatKhmerFullName(
  emp?: {
    first_name?: string | null;
    last_name?: string | null;
    full_name?: string | null;
    display_name?: string | null;
  } | null
): string {
  if (!emp) return "—";
  const last = (emp.last_name || "").trim();
  const first = (emp.first_name || "").trim();

  if (last && first) {
    return `${last} ${first}`;
  }
  if (last) return last;
  if (first) return first;
  if (emp.display_name?.trim()) return emp.display_name.trim();
  if (emp.full_name?.trim()) return emp.full_name.trim();
  return "—";
}

/**
 * Position with the employee level appended, e.g. "Senior HR & Admin Officer (Senior)".
 * Every employee list, picker and detail card shows position this way, matching the
 * Change Status / movement card. A position that already carries its level is left alone.
 */
export function formatEmployeePosition(
  position?: string | null,
  level?: string | null,
): string {
  const role = (position || "").trim();
  const employeeLevel = (level || "").trim();
  if (!role) return "";
  if (!employeeLevel) return role;
  if (role.toLowerCase().includes(`(${employeeLevel.toLowerCase()})`)) return role;
  return `${role} (${employeeLevel})`;
}

/**
 * Designation for an employee record: position (falling back to role) plus its level,
 * e.g. "Senior HR & Admin Officer (Senior)". Every employee search result and picker
 * shows position this way, so the level never disappears depending on which screen the
 * employee was chosen from.
 */
export function formatEmployeeDesignation(
  emp?: {
    position?: string | null;
    role?: string | null;
    employee_level?: string | null;
  } | null,
  fallback = "",
): string {
  if (!emp) return fallback;
  return formatEmployeePosition(emp.position || emp.role, emp.employee_level) || fallback;
}
