import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import type { LeaveRequest, Employee } from "../types";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";

import { useBranchScope } from "@/context/BranchContext";
import type { ActiveCategory, FilterOptionItem } from "@/features/attendance-scheduling/attendance-logs/components/filters/filterFlyoutTypes";
import { EMPTY_EMPLOYEE_FILTERS, type EmployeeFilters } from "@/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestFilters";

const categories: Record<ActiveCategory, keyof EmployeeFilters> = {
  bu: "branch", site: "workLocation", division: "division", department: "department",
  position: "role", employee_type: "employmentType", employee_level: "employeeLevel",
};

function employeeValues(employee: Partial<Omit<Employee, "branch_id">> & { branch_id?: string | null }, branches: Map<string, string>) {
  return {
    bu: employee.bu_full_name || branches.get(employee.branch_id ?? "") || employee.code_bu,
    site: employee.site, division: employee.division, department: employee.department,
    position: employee.position || employee.role,
    employee_type: employee.employment_type || employee.contract_type,
    employee_level: employee.employee_level,
  };
}

// The shared menu serializes IDs with commas. BU names can contain commas.
function optionId(label: string) {
  return "leave-" + encodeURIComponent(label.trim().toLowerCase());
}

function buildEmployeeMenu(employees: Employee[], requests: LeaveRequest[], branches: Map<string, string>) {
  const values = new Map(employees.map(employee => [employee.id, employeeValues(employee, branches)]));
  // Reviewers can receive scoped leave requests without a separate team directory.
  for (const request of requests) {
    if (request.employees && !values.has(request.employee_id)) {
      values.set(request.employee_id, employeeValues(request.employees, branches));
    }
  }
  const options = {} as Record<ActiveCategory, FilterOptionItem[]>;
  for (const category of Object.keys(categories) as ActiveCategory[]) {
    const unique = new Map<string, string>();
    for (const row of values.values()) {
      const label = row[category]?.trim();
      if (label) unique.set(optionId(label), label);
    }
    options[category] = Array.from(unique, ([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
  return { values, options };
}

function activeSelections(filters: EmployeeFilters) {
  return (Object.keys(categories) as ActiveCategory[]).flatMap(category => {
    const value = filters[categories[category]];
    return value && value !== "all" ? [{ category, ids: new Set(value.split(",")) }] : [];
  });
}

export interface LeaveEmployeeMenu {
  options: Record<ActiveCategory, FilterOptionItem[]>;
  filters: EmployeeFilters;
  active: boolean;
  change: (filters: EmployeeFilters) => void;
}

export function useLeaveFilters(
  requests: LeaveRequest[],
  employees: Employee[],
  onInspectRequest?: (req: LeaveRequest) => void
) {
  const [searchParams] = useSearchParams();

  // Filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const setDateRange = useCallback((from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
  }, []);
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("all");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [employeeFilters, setEmployeeFilters] = useState(EMPTY_EMPLOYEE_FILTERS);
  const { visibleBranches } = useBranchScope();
  const menu = useMemo(() => buildEmployeeMenu(employees, requests,
    new Map(visibleBranches.map(branch => [branch.id, branch.name]))), [employees, requests, visibleBranches]);
  const selections = useMemo(() => activeSelections(employeeFilters), [employeeFilters]);

  // Pagination
  const [pageSize, setPageSize] = useState(10);
  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const [pageState, setPageState] = useState<number>(!isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1);

  const [, setSearchParams] = useSearchParams();
  const setPage = useCallback((newPageOrFn: number | ((prev: number) => number)) => {
    setPageState((prev) => {
      const resolved = typeof newPageOrFn === "function" ? newPageOrFn(prev) : newPageOrFn;
      const validPage = Math.max(1, resolved);
      setSearchParams((sp) => {
        const next = new URLSearchParams(sp);
        if (validPage > 1) {
          next.set("page", String(validPage));
        } else {
          next.delete("page");
        }
        return next;
      });
      return validPage;
    });
  }, [setSearchParams]);

  // Deep link highlight
  const highlightId = searchParams.get("highlight");
  const handledTargetRef = useRef<string | null>(null);

  useEffect(() => {
    const targetId = highlightId || searchParams.get("requestId");
    if (!targetId || handledTargetRef.current === targetId) return;

    const req = requests.find((r) => r.id === targetId || r.employee_id === targetId);
    if (req) {
      handledTargetRef.current = targetId;
      setStatusFilter("all");
      const idx = requests.indexOf(req);
      if (idx !== -1) setPage(Math.floor(idx / pageSize) + 1);
      onInspectRequest?.(req);
      const t = setTimeout(() => {
        const desktopEl = document.getElementById(`leave-request-desktop-${req.id}`);
        const mobileEl = document.getElementById(`leave-request-mobile-${req.id}`);
        const el =
          (desktopEl && desktopEl.offsetParent !== null && desktopEl) ||
          (mobileEl && mobileEl.offsetParent !== null && mobileEl) ||
          desktopEl ||
          mobileEl;
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
      return () => clearTimeout(t);
    }

    // Only inspect requests already returned within the user's authorized scope.
  }, [highlightId, searchParams, requests, pageSize, onInspectRequest, setPage]);

  // One entry per employee that actually has a request, so the list stays short.
  const employeeOptions = useMemo(() => {
    const ids = new Set(requests.map((request) => request.employee_id));
    return employees
      .filter((employee) => ids.has(employee.id))
      .map((employee) => ({ value: employee.id, label: getLeaveEmployeeName(employee) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [employees, requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (leaveTypeFilter !== "all" && r.leave_type !== leaveTypeFilter) return false;
      if (employeeFilter !== "all" && r.employee_id !== employeeFilter) return false;
      if (dateFrom && r.end_date < dateFrom) return false;
      if (dateTo && r.start_date > dateTo) return false;
      const values = menu.values.get(r.employee_id);
      if (!selections.every(({ category, ids }) => ids.has(optionId(values?.[category] ?? "")))) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const empName = getLeaveEmployeeName(r.employees).toLowerCase();
        const empFirstLast = `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.toLowerCase();
        const empCode = (r.employees?.employee_code || r.employees?.biometric_user_id || "").toLowerCase();
        const empRole = (r.employees?.role || "").toLowerCase();
        const empDept = (r.employees?.department || "").toLowerCase();
        const leaveType = (r.leave_type || "").toLowerCase();
        const reason = (r.reason || "").toLowerCase();
        if (
          !empName.includes(q) &&
          !empFirstLast.includes(q) &&
          !empCode.includes(q) &&
          !empRole.includes(q) &&
          !empDept.includes(q) &&
          !leaveType.includes(q) &&
          !reason.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    requests,
    statusFilter,
    leaveTypeFilter,
    employeeFilter,
    dateFrom,
    dateTo,
    searchQuery,
    selections,
    menu,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const safePage = Math.min(pageState, totalPages);
  const pageStart = filteredRequests.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, filteredRequests.length);
  const pagedRows = filteredRequests.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    if (pageState > totalPages) setPage(totalPages);
  }, [pageState, totalPages, setPage]);

  return {
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    dateFrom,
    dateTo,
    setDateRange,
    leaveTypeFilter,
    setLeaveTypeFilter,
    employeeFilter,
    setEmployeeFilter,
    employeeOptions,
    employeeMenu: {
      filters: employeeFilters, options: menu.options, active: selections.length > 0, change: setEmployeeFilters,
    } satisfies LeaveEmployeeMenu,
    pageSize,
    setPageSize,
    page: pageState,
    setPage,
    filteredRequests,
    totalPages,
    safePage,
    pageStart,
    pageEnd,
    pagedRows,
  };
}
