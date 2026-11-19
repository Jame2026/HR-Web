import { addDaysYMD, todayYMD } from "@/lib/date";
import type { TimeRequest } from "../../types";

export const TIME_REQUEST_DATE_PRESETS = [
  { id: "all", label: "All Date" },
  { id: "today", label: "Today" },
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "this_year", label: "This year" },
  { id: "last_year", label: "Last year" },
  { id: "custom", label: "Custom range" },
] as const;

export type TimeRequestDatePreset = typeof TIME_REQUEST_DATE_PRESETS[number]["id"];
export type TimeRequestStatus = TimeRequest["status"];

export interface EmployeeFilters {
  branch?: string;          // BU filter: comma-separated branch IDs or names, or ""
  workLocation?: string;    // Site filter: comma-separated site/work location IDs, or "all"
  division?: string;        // Division filter: comma-separated or "all"
  department?: string;      // Department filter: comma-separated or "all"
  role?: string;            // Position filter: comma-separated or "all"
  employmentType?: string;  // Employee Type filter: comma-separated or "all"
  employeeLevel?: string;   // Employee Level filter: comma-separated or ""
}

export const EMPTY_EMPLOYEE_FILTERS: EmployeeFilters = {
  branch: "",
  workLocation: "all",
  division: "all",
  department: "all",
  role: "all",
  employmentType: "all",
  employeeLevel: "",
};

export interface TimeRequestListFilterValue {
  datePreset: TimeRequestDatePreset;
  dateRange: { start: string; end: string } | null;
  statuses: TimeRequestStatus[] | null;
  employee: EmployeeFilters;
}

export const INITIAL_TIME_REQUEST_FILTERS: TimeRequestListFilterValue = {
  datePreset: "all",
  dateRange: null,
  statuses: null,
  employee: EMPTY_EMPLOYEE_FILTERS,
};

export function hasActiveEmployeeFilters(employee?: EmployeeFilters | null): boolean {
  if (!employee) return false;
  return Boolean(
    (employee.branch && employee.branch !== "all") ||
    (employee.workLocation && employee.workLocation !== "all") ||
    (employee.division && employee.division !== "all") ||
    (employee.department && employee.department !== "all") ||
    (employee.role && employee.role !== "all") ||
    (employee.employmentType && employee.employmentType !== "all") ||
    Boolean(employee.employeeLevel && employee.employeeLevel !== "all")
  );
}

export function countActiveTimeRequestFilters(value: TimeRequestListFilterValue): number {
  const employee = value.employee || EMPTY_EMPLOYEE_FILTERS;
  return [
    value.datePreset !== "all" || Boolean(value.dateRange),
    (value.statuses?.length ?? 0) > 0,
    employee.branch && employee.branch !== "all",
    employee.workLocation && employee.workLocation !== "all",
    employee.division && employee.division !== "all",
    employee.department && employee.department !== "all",
    employee.role && employee.role !== "all",
    employee.employmentType && employee.employmentType !== "all",
    employee.employeeLevel && employee.employeeLevel !== "all",
  ].filter(Boolean).length;
}

export function getTimeRequestDateRange(
  preset: TimeRequestDatePreset,
  today = todayYMD(),
  start = "",
  end = "",
): TimeRequestListFilterValue["dateRange"] {
  if (preset === "all") return null;
  if (preset === "custom") {
    if (!start || !end) throw new Error("Choose a start date and an end date.");
    if (start > end) throw new Error("End date must be on or after the start date.");
    return { start, end };
  }
  if (preset === "today") return { start: today, end: today };
  const date = new Date(`${today}T12:00:00Z`);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const ymd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  if (preset === "this_week" || preset === "last_week") {
    const weekStart = addDaysYMD(today, -date.getUTCDay() - (preset === "last_week" ? 7 : 0));
    return { start: weekStart, end: addDaysYMD(weekStart, 6) };
  }
  if (preset === "this_month") return { start: ymd(year, month, 1), end: ymd(year, month + 1, 0) };
  if (preset === "last_month") return { start: ymd(year, month - 1, 1), end: ymd(year, month, 0) };
  const targetYear = preset === "last_year" ? year - 1 : year;
  return { start: ymd(targetYear, 0, 1), end: ymd(targetYear, 11, 31) };
}

function parseCsvFilter(val?: string): Set<string> | null {
  if (!val || val === "all") return null;
  const items = val.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return items.length > 0 ? new Set(items) : null;
}

function matchesCandidates(filter: Set<string> | null, values: unknown[]): boolean {
  return !filter || values.filter(Boolean).some((value) => filter.has(String(value).trim().toLowerCase()));
}

export function filterTimeRequests(
  requests: TimeRequest[],
  filters: TimeRequestListFilterValue,
  searchQuery: string,
): TimeRequest[] {
  const query = searchQuery.trim().toLowerCase();
  const branchSet = parseCsvFilter(filters.employee?.branch);
  const locationSet = parseCsvFilter(filters.employee?.workLocation);
  const divisionSet = parseCsvFilter(filters.employee?.division);
  const deptSet = parseCsvFilter(filters.employee?.department);
  const roleSet = parseCsvFilter(filters.employee?.role);
  const typeSet = parseCsvFilter(filters.employee?.employmentType);
  const levelSet = parseCsvFilter(filters.employee?.employeeLevel);

  return requests.filter((request) => {
    // 1. Status Filter
    if (filters.statuses && !filters.statuses.includes(request.status)) return false;

    // 2. Date Filter
    const date = request.date?.slice(0, 10);
    if (filters.dateRange && (!date || date < filters.dateRange.start || date > filters.dateRange.end)) return false;

    const emp = request.employees;

    // 3. BU / Branch Filter
    if (!matchesCandidates(branchSet, [
        request.branch_id,
        request.branches?.id,
        request.branches?.name,
        emp?.branch_id,
        emp?.branches?.id,
        emp?.branches?.name,
        emp?.code_bu,
        emp?.bu_full_name,
      ])) return false;

    // 4. Site / Work Location Filter
    if (!matchesCandidates(locationSet, [
        request.work_location_id,
        request.work_locations?.id,
        request.work_locations?.name,
        emp?.default_work_location_id,
        emp?.site,
      ])) return false;

    // 5. Division Filter
    if (!matchesCandidates(divisionSet, [emp?.division])) return false;

    // 6. Department Filter
    if (!matchesCandidates(deptSet, [emp?.department])) return false;

    // 7. Position / Role Filter
    if (!matchesCandidates(roleSet, [emp?.role, emp?.position])) return false;

    // 8. Employee Type Filter
    const types = [emp?.employment_type, emp?.contract_type]
      .filter(Boolean)
      .flatMap((value) => [String(value), String(value).replaceAll("_", " ")]);
    if (!matchesCandidates(typeSet, types)) return false;

    // 9. Employee Level Filter
    if (!matchesCandidates(levelSet, [
        (emp as any)?.employee_level,
        (emp as any)?.level,
        emp?.status,
      ])) return false;

    // 10. Search Query
    if (!query) return true;
    return [
      `${emp?.first_name || ""} ${emp?.last_name || ""}`,
      emp?.display_name, emp?.full_name, emp?.employee_code, request.reason, request.remark,
    ].some((value) => value?.toLowerCase().includes(query));
  });
}
