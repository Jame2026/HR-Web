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
export type EmployeeFilterKey = "site" | "department" | "designation" | "employeeType";
export type EmployeeFilters = Record<EmployeeFilterKey, string[]>;

export interface TimeRequestListFilterValue {
  datePreset: TimeRequestDatePreset;
  dateRange: { start: string; end: string } | null;
  statuses: TimeRequestStatus[] | null;
  employee: EmployeeFilters;
}

export const EMPTY_EMPLOYEE_FILTERS: EmployeeFilters = {
  site: [], department: [], designation: [], employeeType: [],
};

export const INITIAL_TIME_REQUEST_FILTERS: TimeRequestListFilterValue = {
  datePreset: "all", dateRange: null, statuses: null, employee: EMPTY_EMPLOYEE_FILTERS,
};

export const EMPLOYEE_FILTER_FIELDS: { key: EmployeeFilterKey; label: string }[] = [
  { key: "site", label: "Site" },
  { key: "department", label: "Department" },
  { key: "designation", label: "Designation" },
  { key: "employeeType", label: "Employee Type" },
];

export function getEmployeeFilterValue(request: TimeRequest, key: EmployeeFilterKey): string {
  const employee = request.employees;
  switch (key) {
    case "site": return employee?.site?.trim() || "";
    case "department": return employee?.department?.trim() || "";
    case "designation": return employee?.role?.trim() || employee?.position?.trim() || "";
    case "employeeType": return employee?.employment_type?.trim() || "";
  }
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

export function filterTimeRequests(
  requests: TimeRequest[],
  filters: TimeRequestListFilterValue,
  searchQuery: string,
): TimeRequest[] {
  const query = searchQuery.trim().toLowerCase();
  return requests.filter((request) => {
    if (filters.statuses && !filters.statuses.includes(request.status)) return false;
    const date = request.date?.slice(0, 10);
    if (filters.dateRange && (!date || date < filters.dateRange.start || date > filters.dateRange.end)) return false;
    if (EMPLOYEE_FILTER_FIELDS.some(({ key }) => filters.employee[key].length > 0 &&
      !filters.employee[key].includes(getEmployeeFilterValue(request, key)))) return false;
    if (!query) return true;
    const employee = request.employees;
    return [
      `${employee?.first_name || ""} ${employee?.last_name || ""}`,
      employee?.display_name, employee?.full_name, employee?.employee_code, request.reason, request.remark,
    ].some((value) => value?.toLowerCase().includes(query));
  });
}
