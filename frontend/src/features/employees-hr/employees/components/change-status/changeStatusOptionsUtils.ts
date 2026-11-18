import type { BranchOption } from "./types";
import { BU_DEFAULT_EMPLOYEE_LEVELS } from "@/features/employees-hr/employees/constants";

export function buildBuOptions(buList: BranchOption[], employees: any[]): BranchOption[] {
  const map = new Map<string, BranchOption>();
  buList.forEach((b) => {
    if (b.name && b.id) map.set(b.id, { id: b.id, name: b.name.trim() });
  });
  employees.forEach((e) => {
    const name = e.branches?.name || e.bu_full_name || e.company;
    if (name && e.branch_id && !map.has(e.branch_id)) {
      map.set(e.branch_id, { id: e.branch_id, name: name.trim() });
    }
  });
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function buildDivisionOptions(
  divisions: string[],
  dbDivisions: string[],
  employees: any[],
  selectedEmployee: any,
  currentDivision: string
): string[] {
  const set = new Set<string>();
  divisions.forEach((d) => d && set.add(d.trim()));
  dbDivisions.forEach((d) => d && set.add(d.trim()));
  employees.forEach((e) => { if (e.division) set.add(e.division.trim()); });
  if (selectedEmployee?.division) set.add(selectedEmployee.division.trim());
  if (currentDivision) set.add(currentDivision.trim());
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function buildSiteOptions(
  dbWorkLocations: Array<{ id: string; name: string; branch_id: string | null }>,
  buList: BranchOption[],
  bu: string,
  currentSite: string
): Array<{ value: string; label: string }> {
  const selectedBranchObj = buList.find((b) => b.id === bu);
  const sourceSites = selectedBranchObj
    ? dbWorkLocations.filter((w) => w.branch_id === selectedBranchObj.id)
    : dbWorkLocations;
  const options = sourceSites.map((w) => ({ value: w.id, label: w.name }));
  // Preserve an existing display-only value while references load; saves still require a valid ID.
  if (currentSite && !options.some((option) => option.value === currentSite)) {
    const current = dbWorkLocations.find((w) => w.id === currentSite);
    options.push({ value: currentSite, label: current?.name || currentSite });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

export function buildDepartmentOptions(
  departments: string[],
  dbDepartments: string[],
  employees: any[],
  selectedEmployee: any,
  currentDept: string
): string[] {
  const set = new Set<string>();
  departments.forEach((d) => d && set.add(d.trim()));
  dbDepartments.forEach((d) => d && set.add(d.trim()));
  employees.forEach((e) => { if (e.department) set.add(e.department.trim()); });
  if (selectedEmployee?.department) set.add(selectedEmployee.department.trim());
  if (currentDept) set.add(currentDept.trim());
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function buildPositionOptions(
  positions: string[],
  dbPositions: string[],
  employees: any[],
  selectedEmployee: any,
  currentPosition: string
): string[] {
  const set = new Set<string>();
  positions.forEach((p) => p && set.add(p.trim()));
  dbPositions.forEach((p) => p && set.add(p.trim()));
  employees.forEach((e) => {
    const pos = e.position || e.role;
    if (pos) set.add(pos.trim());
  });
  if (selectedEmployee?.position) set.add(selectedEmployee.position.trim());
  if (selectedEmployee?.role) set.add(selectedEmployee.role.trim());
  if (currentPosition) set.add(currentPosition.trim());
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function buildEmployeeLevelOptions(
  dbEmployeeLevels: string[],
  employees: any[],
  currentLevel: string
): string[] {
  const sourceLevels = dbEmployeeLevels.length > 0 ? dbEmployeeLevels : BU_DEFAULT_EMPLOYEE_LEVELS;
  const result: string[] = [];
  const seen = new Set<string>();

  sourceLevels.forEach((lvl) => {
    const trimmed = lvl.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      result.push(trimmed);
    }
  });

  if (currentLevel && !seen.has(currentLevel.trim().toLowerCase())) {
    seen.add(currentLevel.trim().toLowerCase());
    result.push(currentLevel.trim());
  }

  employees.forEach((emp) => {
    const level = (emp.employee_level || emp.level)?.trim();
    if (level && !seen.has(level.toLowerCase())) {
      seen.add(level.toLowerCase());
      result.push(level);
    }
  });

  return result;
}
