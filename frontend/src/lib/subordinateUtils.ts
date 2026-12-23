export interface MinimalEmployeeHierarchy {
  id: string;
  reports_to?: string | null;
  line_manager?: string | null;
  head_of_department_id?: string | null;
  head_of_department?: string | null;
  [key: string]: any;
}

/**
 * Returns a Set of employee IDs that report to the given manager,
 * traversing direct reports and multi-tier sub-reports.
 * By default, includes the manager themselves so self-records remain visible.
 */
export function getSubordinateEmployeeIds<T extends MinimalEmployeeHierarchy>(
  allEmployees: T[],
  currentEmployee: MinimalEmployeeHierarchy | null | undefined,
  includeSelf = true
): Set<string> {
  const subordinateIds = new Set<string>();
  if (!currentEmployee?.id) return subordinateIds;

  if (includeSelf) {
    subordinateIds.add(currentEmployee.id);
  }

  // Collect potential names and identifiers the employee might be referenced by in `line_manager`
  const managerAliases = new Set<string>(
    [
      currentEmployee.id,
      currentEmployee.display_name,
      currentEmployee.full_name,
      `${currentEmployee.last_name || ""} ${currentEmployee.first_name || ""}`.trim(),
      `${currentEmployee.first_name || ""} ${currentEmployee.last_name || ""}`.trim(),
      currentEmployee.email,
    ]
      .filter(Boolean)
      .map((s: string) => s.toLowerCase().trim())
  );

  const queue: string[] = [currentEmployee.id];

  // 1. Direct reports: match reports_to UUID or line_manager name/ID
  for (const emp of allEmployees) {
    if (!emp || emp.id === currentEmployee.id) continue;

    const matchesReportsTo = emp.reports_to === currentEmployee.id;
    const lm = (emp.line_manager || "").toLowerCase().trim();
    const matchesLineManager = Boolean(lm && managerAliases.has(lm));
    const matchesHeadOfDepartmentId = emp.head_of_department_id === currentEmployee.id;
    const hod = (emp.head_of_department || "").toLowerCase().trim();
    const matchesHeadOfDepartmentName = Boolean(hod && managerAliases.has(hod));

    if (matchesReportsTo || matchesLineManager || matchesHeadOfDepartmentId || matchesHeadOfDepartmentName) {
      if (!subordinateIds.has(emp.id)) {
        subordinateIds.add(emp.id);
        queue.push(emp.id);
      }
    }
  }

  // 2. Multi-tier recursive traversal (reports of direct reports)
  // Safely guards against circular references
  while (queue.length > 0) {
    const parentId = queue.shift()!;
    for (const emp of allEmployees) {
      if (!emp) continue;
      if (emp.reports_to === parentId && !subordinateIds.has(emp.id)) {
        subordinateIds.add(emp.id);
        queue.push(emp.id);
      }
    }
  }

  return subordinateIds;
}

/**
 * Filters an employee array to only include the manager and their subordinate tree.
 */
export function filterSubordinateEmployees<T extends MinimalEmployeeHierarchy>(
  allEmployees: T[],
  currentEmployee: MinimalEmployeeHierarchy | null | undefined,
  includeSelf = true
): T[] {
  if (!currentEmployee?.id) return allEmployees;
  const subIds = getSubordinateEmployeeIds(allEmployees, currentEmployee, includeSelf);
  return allEmployees.filter((e) => subIds.has(e.id));
}

