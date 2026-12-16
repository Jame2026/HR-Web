import type { EmployeeFilters } from "@/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestFilters";
import type { MissionRecord } from "../types";

export type { EmployeeFilters };
export { EMPTY_EMPLOYEE_FILTERS } from "@/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestFilters";

/** Employee fields the mission list returns, as the Filters menu reads them. */
type FilterEmployee = {
  branch_id?: string | null;
  branches?: { id?: string; name?: string } | null;
  code_bu?: string | null;
  bu_full_name?: string | null;
  default_work_location_id?: string | null;
  site?: string | null;
  division?: string | null;
  department?: string | null;
  role?: string | null;
  position?: string | null;
  employment_type?: string | null;
  contract_type?: string | null;
  employee_level?: string | null;
};

/** Comma-separated selection to a lower-case set; empty or "all" means no restriction. */
function parseCsvFilter(value?: string): Set<string> | null {
  if (!value || value === "all") return null;
  const items = value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return items.length > 0 ? new Set(items) : null;
}

/** True when there is no restriction, or any candidate id or label is selected. */
function matchesCandidates(filter: Set<string> | null, values: unknown[]): boolean {
  return !filter || values.filter(Boolean).some((value) => filter.has(String(value).trim().toLowerCase()));
}

/** Number of Filters-menu categories in use, for the Clear filters button. */
export function countActiveEmployeeFilters(filters: EmployeeFilters): number {
  return [filters.branch, filters.workLocation, filters.division, filters.department, filters.role, filters.employmentType, filters.employeeLevel]
    .filter((value) => value && value !== "all").length;
}

/**
 * Applies the Filters menu (BU, Site, Division, Department, Position, Employee Type, Employee Level)
 * to missions, with the same matching rules as the Time Request list.
 */
export function filterMissionsByEmployee(missions: MissionRecord[], filters: EmployeeFilters): MissionRecord[] {
  const branchSet = parseCsvFilter(filters.branch);
  const locationSet = parseCsvFilter(filters.workLocation);
  const divisionSet = parseCsvFilter(filters.division);
  const deptSet = parseCsvFilter(filters.department);
  const roleSet = parseCsvFilter(filters.role);
  const typeSet = parseCsvFilter(filters.employmentType);
  const levelSet = parseCsvFilter(filters.employeeLevel);
  if (!branchSet && !locationSet && !divisionSet && !deptSet && !roleSet && !typeSet && !levelSet) return missions;

  return missions.filter((mission) => {
    const emp = (mission.employees ?? null) as FilterEmployee | null;
    if (!matchesCandidates(branchSet, [
      emp?.branch_id, emp?.branches?.id, emp?.branches?.name, emp?.code_bu, emp?.bu_full_name,
    ])) return false;
    if (!matchesCandidates(locationSet, [emp?.default_work_location_id, emp?.site])) return false;
    if (!matchesCandidates(divisionSet, [emp?.division])) return false;
    if (!matchesCandidates(deptSet, [emp?.department])) return false;
    if (!matchesCandidates(roleSet, [emp?.role, emp?.position])) return false;
    const types = [emp?.employment_type, emp?.contract_type]
      .filter(Boolean)
      .flatMap((value) => [String(value), String(value).replaceAll("_", " ")]);
    if (!matchesCandidates(typeSet, types)) return false;
    return matchesCandidates(levelSet, [emp?.employee_level]);
  });
}
