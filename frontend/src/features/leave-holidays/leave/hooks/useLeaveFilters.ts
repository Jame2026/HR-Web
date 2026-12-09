import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import type { LeaveRequest, Employee } from "../types";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";

function selectedFilterValues(value: string): string[] {
  if (!value || value === "all") return [];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  const set = new Set<string>();
  values.forEach((value) => {
    const normalized = String(value ?? "").trim();
    if (normalized) set.add(normalized);
  });
  return Array.from(set).sort((left, right) => left.localeCompare(right));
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
  const [buFilter, setBuFilter] = useState("");
  const [siteFilter, setSiteFilter] = useState("all");
  const [divisionFilter, setDivisionFilter] = useState("");
  const [positionFilter, setPositionFilter] = useState("");

  // Pagination
  const [pageSize, setPageSize] = useState(10);
  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const [page, setPageState] = useState<number>(!isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1);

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

  const buOptions = useMemo(() => uniqueSorted(employees.map((e) => e.bu_full_name)), [employees]);
  const siteOptions = useMemo(() => uniqueSorted(employees.map((e) => e.site)), [employees]);
  const divisions = useMemo(() => uniqueSorted(employees.map((e) => e.division)), [employees]);
  const positions = useMemo(
    () => uniqueSorted(employees.map((e) => e.position || e.role)),
    [employees]
  );
  const employeeIndex = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees]
  );

  // One entry per employee that actually has a request, so the list stays short.
  const employeeOptions = useMemo(() => {
    const ids = new Set(requests.map((request) => request.employee_id));
    return employees
      .filter((employee) => ids.has(employee.id))
      .map((employee) => ({ value: employee.id, label: getLeaveEmployeeName(employee) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [employees, requests]);

  const filteredRequests = useMemo(() => {
    const buSelected = selectedFilterValues(buFilter);
    const siteSelected = selectedFilterValues(siteFilter);
    const divisionSelected = selectedFilterValues(divisionFilter);
    const positionSelected = selectedFilterValues(positionFilter);
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (leaveTypeFilter !== "all" && r.leave_type !== leaveTypeFilter) return false;
      if (employeeFilter !== "all" && r.employee_id !== employeeFilter) return false;
      if (dateFrom && r.end_date < dateFrom) return false;
      if (dateTo && r.start_date > dateTo) return false;
      const record = employeeIndex.get(r.employee_id);
      if (buSelected.length > 0 && !buSelected.includes((record?.bu_full_name || "").toLowerCase())) return false;
      if (siteSelected.length > 0 && !siteSelected.includes((record?.site || "").toLowerCase())) return false;
      if (divisionSelected.length > 0 && !divisionSelected.includes((record?.division || "").toLowerCase())) return false;
      if (positionSelected.length > 0) {
        const role = (r.employees?.role || record?.role || "").toLowerCase();
        const position = (record?.position || "").toLowerCase();
        const matchesPosition = positionSelected.some(
          (selected) =>
            (role !== "" && (role === selected || role.includes(selected))) ||
            (position !== "" && (position === selected || position.includes(selected)))
        );
        if (!matchesPosition) return false;
      }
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
    buFilter,
    siteFilter,
    divisionFilter,
    positionFilter,
    employeeIndex,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = filteredRequests.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, filteredRequests.length);
  const pagedRows = filteredRequests.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages, setPage]);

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
    buFilter,
    setBuFilter,
    siteFilter,
    setSiteFilter,
    divisionFilter,
    setDivisionFilter,
    positionFilter,
    setPositionFilter,
    buOptions,
    siteOptions,
    divisions,
    positions,
    pageSize,
    setPageSize,
    page,
    setPage,
    filteredRequests,
    totalPages,
    safePage,
    pageStart,
    pageEnd,
    pagedRows,
  };
}
