import type { AttendanceRecord, Employee } from "../types";
import type { Holiday } from "@/features/leave-holidays";
import type { DateBounds } from "./attendanceDateRangeUtils";
import { matchAttendanceRecord } from "./attendanceFilterMatcher";
import { expandRecordsToCalendarDays } from "./attendanceCalendarExpansion";
import type { LeaveDayEntry } from "../services/attendanceLeaveService";

export interface AttendanceEmployeeFilters {
  filterEmployeeId: string;
  filterBranch: string;
  filterWorkLocation: string;
  filterDivision: string;
  filterDepartment: string;
  filterRole: string;
  filterEmploymentType: string;
  filterEmployeeLevel: string;
  searchQuery: string;
}

export interface AttendanceSelectionFilters extends AttendanceEmployeeFilters {
  filterStatus: string;
  dateBounds: DateBounds | null;
  todayYMD: string;
}

type FilterableEmployee = Employee & { employee_level?: string | null };

// Expansion intentionally uses different matching rules from existing attendance records.
export function matchAttendanceExpansionEmployee(e: FilterableEmployee, p: AttendanceEmployeeFilters): boolean {
  if (p.filterEmployeeId !== "all" && e.id !== p.filterEmployeeId) return false;
  if (p.filterBranch) {
    const branchList = p.filterBranch.split(",").map((s) => s.trim()).filter(Boolean);
    if (branchList.length > 0) {
      const empBranchId = e.branch_id || "";
      const empBranchName = (e.branches?.name || "").toLowerCase();
      const matched = branchList.some((s) => {
        const sLower = s.toLowerCase();
        return empBranchId === s || empBranchName === sLower || empBranchName.includes(sLower);
      });
      if (!matched) return false;
    }
  }
  if (p.filterWorkLocation && p.filterWorkLocation !== "all") {
    const locList = p.filterWorkLocation.split(",").map((s) => s.trim()).filter(Boolean);
    if (locList.length > 0) {
      const empLocId = e.default_work_location_id || "";
      const empSite = (e.site || "").toLowerCase();
      const matched = locList.some((s) => {
        const rawId = s.startsWith("site:") ? s.substring(5) : s;
        return empLocId === rawId || empSite === rawId.toLowerCase() || empSite.includes(rawId.toLowerCase());
      });
      if (!matched) return false;
    }
  }
  if (p.filterDivision && p.filterDivision !== "all") {
    const divList = p.filterDivision.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (divList.length > 0 && !divList.includes((e.division || "").toLowerCase())) return false;
  }
  if (p.filterDepartment !== "all") {
    const deptsList = p.filterDepartment.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (deptsList.length > 0 && !deptsList.includes((e.department || "").toLowerCase())) return false;
  }
  if (p.filterRole !== "all") {
    const rolesList = p.filterRole.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const role = (e.role || "").toLowerCase();
    if (rolesList.length > 0 && !rolesList.some((value) => role === value || role.includes(value))) return false;
  }
  if (p.filterEmploymentType !== "all") {
    const typesList = p.filterEmploymentType.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const empType = (e.employment_type || e.contract_type || "").toLowerCase();
    if (typesList.length > 0 && !typesList.some((t) => empType === t || empType.includes(t))) return false;
  }
  if (p.filterEmployeeLevel) {
    const levelList = p.filterEmployeeLevel.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const empLevel = (e.employee_level || "").toLowerCase();
    if (levelList.length > 0 && !levelList.some((l) => empLevel === l || empLevel.includes(l))) return false;
  }
  const query = p.searchQuery.trim().toLowerCase();
  if (query) {
    const qWords = query.split(/\s+/).filter(Boolean);
    const full = `${e.first_name || ""} ${e.last_name || ""} ${e.display_name || ""} ${e.full_name || ""} ${e.last_name || ""} ${e.first_name || ""} ${e.employee_code || ""} ${e.biometric_user_id || ""}`.toLowerCase();
    const matchesAllWords = qWords.length > 0 && qWords.every((w) => full.includes(w));
    const matchesExactPhrase = full.includes(query);
    if (!matchesExactPhrase && !matchesAllWords) return false;
  }
  return true;
}

export function recordsInAttendanceDateBounds(records: AttendanceRecord[], dateBounds: DateBounds | null): AttendanceRecord[] {
  if (dateBounds) {
    return records.filter((r) => {
      const d = (r.date || "").slice(0, 10);
      return d >= dateBounds.start && d <= dateBounds.end;
    });
  }
  return records;
}

export function sortAttendanceRecords(records: AttendanceRecord[], sortField: string, sortOrder: "asc" | "desc"): AttendanceRecord[] {
  return [...records].sort((a, b) => {
    if (sortField === "date") {
      const comp = (a.date || "").localeCompare(b.date || "");
      return sortOrder === "desc" ? -comp : comp;
    }
    if (sortField === "employee") {
      const nameA = a.employees?.display_name || a.employees?.full_name || `${a.employees?.last_name || ""} ${a.employees?.first_name || ""}`;
      const nameB = b.employees?.display_name || b.employees?.full_name || `${b.employees?.last_name || ""} ${b.employees?.first_name || ""}`;
      const comp = nameA.localeCompare(nameB);
      return sortOrder === "desc" ? -comp : comp;
    }
    return 0;
  });
}

export function selectAttendanceRecords(
  records: AttendanceRecord[],
  employees: Employee[],
  filters: AttendanceSelectionFilters,
  sortField: string,
  sortOrder: "asc" | "desc",
  holidays: Holiday[] = [],
  leaveDays: LeaveDayEntry[] = []
): AttendanceRecord[] {
  const matchedEmployees = employees.filter((employee) => matchAttendanceExpansionEmployee(employee, filters));
  // Bounded views include generated absences; the legacy all-dates preset stays record-only.
  const candidateRecords = filters.dateBounds
    ? expandRecordsToCalendarDays(records, matchedEmployees, filters.dateBounds, filters.todayYMD, sortOrder, holidays, leaveDays)
    : records;
  // Do not forward division: it has historically applied only to employee expansion.
  const rawMatches = candidateRecords.filter((record) => matchAttendanceRecord(record, {
    filterStatus: filters.filterStatus,
    filterDepartment: filters.filterDepartment,
    filterRole: filters.filterRole,
    filterEmploymentType: filters.filterEmploymentType,
    filterEmployeeLevel: filters.filterEmployeeLevel,
    filterEmployeeId: filters.filterEmployeeId,
    filterWorkLocation: filters.filterWorkLocation,
    filterBranch: filters.filterBranch,
    dateBounds: filters.dateBounds,
    searchQuery: filters.searchQuery,
    todayYMD: filters.todayYMD,
  }));
  return sortAttendanceRecords(rawMatches, sortField, sortOrder);
}
