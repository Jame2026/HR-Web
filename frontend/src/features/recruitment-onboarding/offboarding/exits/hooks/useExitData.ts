import { useState, useCallback, useEffect, useMemo } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import type { EmployeeExit } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult, listBranches } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";
import { DEFAULT_EXIT_STATUS_TYPES, type ExitStatusTypeSetting } from "../settings/types";

const DEFAULT_EMPLOYEE_TYPES = ["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"];
const DEFAULT_EMPLOYEE_LEVELS = ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"];

function splitLowerList(value: string): string[] {
  return value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function splitList(value: string): string[] {
  return value.split(",").map((s) => s.trim()).filter(Boolean);
}

function parseExitRow(row: any): EmployeeExit {
  let is_blacklisted = Boolean(row.is_blacklisted);
  let remark = row.remark || "";
  let contract_type = row.contract_type || "";
  let severance_pay_info = row.severance_pay_info || null;
  let reason_description = row.reason_description || "";

  if (typeof reason_description === "string" && reason_description.startsWith("[EXIT_META:")) {
    const endIdx = reason_description.indexOf("]");
    if (endIdx !== -1) {
      try {
        const metaStr = reason_description.slice(11, endIdx);
        const meta = JSON.parse(metaStr);
        if (meta.is_blacklisted !== undefined) is_blacklisted = Boolean(meta.is_blacklisted);
        if (meta.remark !== undefined) remark = meta.remark;
        if (meta.contract_type !== undefined) contract_type = meta.contract_type;
        if (meta.severance_pay_info !== undefined) severance_pay_info = meta.severance_pay_info;
        reason_description = reason_description.slice(endIdx + 1);
      } catch {
        // preserve
      }
    }
  }

  return {
    ...row,
    is_blacklisted,
    remark,
    contract_type,
    severance_pay_info,
    reason_description,
  };
}

export function useExitData() {
  const { targetBranch, userBranchId, isPartnerBranchBlocked } = useBranchScope();
  const { isEmployee, isAdmin, isSuperAdmin, isLineManager } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const activeBranch = targetBranch || userBranchId || null;
  const [exits, setExits] = useState<EmployeeExit[]>([]);
  const [statusTypes, setStatusTypes] = useState<ExitStatusTypeSetting[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterExitType, setFilterExitType] = useState("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterBranch, setFilterBranch] = useState("");
  const [filterWorkLocation, setFilterWorkLocation] = useState("all");
  const [filterDivision, setFilterDivision] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterEmployeeType, setFilterEmployeeType] = useState("");
  const [filterEmployeeLevel, setFilterEmployeeLevel] = useState("");

  // Reference options for FilterFlyoutMenu
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [workLocations, setWorkLocations] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [employeeTypes] = useState<string[]>(DEFAULT_EMPLOYEE_TYPES);
  const [employeeLevels, setEmployeeLevels] = useState<string[]>(DEFAULT_EMPLOYEE_LEVELS);

  useEffect(() => {
    const loadLookup = async (path: string, setter: (vals: string[]) => void, fallback: string[] = []) => {
      const { data, error } = await asResult(api.get<Array<{ name?: string | null }>>(`/reference/${path}`));
      if (!error && data) {
        const vals = Array.from(new Set(data.map((d) => d.name).filter(Boolean))) as string[];
        vals.sort((a, b) => a.localeCompare(b));
        setter(vals.length > 0 ? vals : fallback);
      } else if (fallback.length > 0) {
        setter(fallback);
      }
    };

    listBranches().then(setBranches).catch(() => {});
    api.get<{ id: string; name: string; branch_id: string }[]>("/reference/work-locations")
      .then(setWorkLocations).catch(() => {});
    loadLookup("departments", setDepartments);
    loadLookup("divisions", setDivisions);
    loadLookup("positions", setPositions);
    loadLookup("employee-levels", setEmployeeLevels, DEFAULT_EMPLOYEE_LEVELS);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    let query = recordTable("employee_exits")
      .select(
        "*, employees(first_name, last_name, role, department, status, avatar_url, branch_id, biometric_user_id, employee_code, contract_type, start_date, join_date, contract_effective_date, branches(id, name))"
      )
      .where((row) => !row.status || row.status !== "cancelled")
      .order("last_working_day", { ascending: false });

    // If regular employee, scope to their own record
    if (isEmployee && !isAdmin && !isSuperAdmin && !isLineManager && myEmployee?.id) {
      query = query.eq("employee_id", myEmployee.id);
    } else if (isPartnerBranchBlocked && activeBranch) {
      query = query.eq("employees.branch_id", activeBranch);
    }

    const [{ data, error }, employees, statusSettings] = await Promise.all([
      query,
      api.get<any[]>("/employees/directory").catch(() => []),
      api.get<Array<{ key: string; value: string }>>("/settings/system?keys=exit_status_types").catch(() => []),
    ]);
    let configuredStatuses: ExitStatusTypeSetting[];
    try {
      const saved = JSON.parse(statusSettings.find((row) => row.key === "exit_status_types")?.value || "null");
      configuredStatuses = normalizeStatuses(saved);
    } catch { configuredStatuses = DEFAULT_EXIT_STATUS_TYPES; }
    setStatusTypes(configuredStatuses);
    if (!error) {
      const formattedEmps = (employees || []).map((x: any) => ({
        ...x,
        branches: Array.isArray(x.branches) ? x.branches[0] : x.branches || null,
        work_locations: Array.isArray(x.work_locations) ? x.work_locations[0] : x.work_locations || null,
      }));
      const empMap = new Map(formattedEmps.map((e: any) => [e.id, e]));
      const records = ((data as any[]) || []).map(parseExitRow).map((rec) => {
        const liveEmp = empMap.get(rec.employee_id) || ((rec.employees as any)?.id ? empMap.get((rec.employees as any).id) : null);
        return { ...rec, employees: liveEmp || rec.employees };
      });
      const employeesWithExit = new Set(records.map((exit) => exit.employee_id).filter(Boolean));
      const recoverableStatuses = new Set([
        "inactive", "suspended", "deactivated", "exited", "blacklisted",
        ...configuredStatuses.filter((item) => item.status === "active").map((item) => item.name.toLowerCase().replace(/[\s-]+/g, "_")),
      ]);
      const recoverable = formattedEmps
        .filter((employee) => recoverableStatuses.has(String(employee.status).toLowerCase().replace(/[\s-]+/g, "_")) || recoverableStatuses.has(String(employee.status).toLowerCase()))
        .filter((employee) => !employeesWithExit.has(employee.id))
        .filter((employee) => !isPartnerBranchBlocked || !activeBranch || employee.branch_id === activeBranch)
        .map((employee) => ({
          id: `status-recovery-${employee.id}`,
          employee_id: employee.id,
          exit_type: "status_recovery",
          last_working_day: "",
          reason_type: "Status recovery",
          reason_description: `Employee status: ${employee.status}`,
          status: "active" as const,
          created_at: employee.updated_at || employee.created_at || new Date().toISOString(),
          document_url: null,
          document_name: null,
          recorded_by: null,
          is_status_recovery: true,
          employees: employee,
        } as EmployeeExit));
      setExits([...records, ...recoverable]);
    }
    setLoading(false);
  }, [activeBranch, isPartnerBranchBlocked, isEmployee, isAdmin, isSuperAdmin, isLineManager, myEmployee?.id]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Filtered exits ──────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const branchIds = filterBranch && filterBranch !== "all" ? splitList(filterBranch) : [];
    const locIds = filterWorkLocation && filterWorkLocation !== "all" ? splitList(filterWorkLocation) : [];
    const divs = splitLowerList(filterDivision);
    const deptsArr = splitLowerList(filterDept);
    const rolesArr = splitLowerList(filterRole);
    const typesArr = splitLowerList(filterEmployeeType);
    const levelsArr = splitLowerList(filterEmployeeLevel);

    return exits.filter((ex) => {
      const emp = ex.employees as any;
      const empName = `${emp?.last_name ?? ""} ${emp?.first_name ?? ""}`.toLowerCase();
      const buName = (emp?.branches?.name ?? "").toLowerCase();
      const empCode = String(emp?.employee_code ?? "").toLowerCase();
      if (q && !empName.includes(q) && !ex.employee_id?.toLowerCase().includes(q) && !buName.includes(q) && !empCode.includes(q)) return false;
      if (filterExitType !== "all" && ex.exit_type !== filterExitType) return false;
      if (filterDateFrom && ex.last_working_day < filterDateFrom) return false;
      if (filterDateTo && ex.last_working_day > filterDateTo) return false;

      if (branchIds.length > 0) {
        const empBranch = emp?.branch_id || emp?.branches?.id || emp?.branches?.name;
        const empBranchName = String(emp?.branches?.name ?? "").toLowerCase();
        if (!branchIds.some((b) => b === empBranch || empBranchName === b.toLowerCase())) return false;
      }
      if (locIds.length > 0) {
        const empLoc = emp?.default_work_location_id || emp?.site || emp?.work_locations?.name;
        const empLocName = String(emp?.work_locations?.name ?? "").toLowerCase();
        if (!locIds.some((l) => l === empLoc || empLocName === l.toLowerCase())) return false;
      }
      if (divs.length > 0 && !divs.includes(String(emp?.division ?? "").toLowerCase())) return false;
      if (deptsArr.length > 0 && !deptsArr.includes(String(emp?.department ?? "").toLowerCase())) return false;
      if (rolesArr.length > 0) {
        const empRole = String(emp?.position || emp?.role || "").toLowerCase();
        if (!rolesArr.includes(empRole)) return false;
      }
      if (typesArr.length > 0 && !typesArr.includes(String(emp?.employment_type ?? "").toLowerCase())) return false;
      if (levelsArr.length > 0 && !levelsArr.includes(String(emp?.employee_level ?? "").toLowerCase())) return false;

      return true;
    });
  }, [
    exits, searchQuery, filterExitType, filterDateFrom, filterDateTo,
    filterBranch, filterWorkLocation, filterDivision, filterDept,
    filterRole, filterEmployeeType, filterEmployeeLevel,
  ]);

  // ── Stats ───────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return {
      total: exits.length,
      exitedEmployees: new Set(exits.filter((exit) => !exit.is_status_recovery).map((exit) => exit.employee_id).filter(Boolean)).size,
      thisMonth: exits.filter((e) => e.last_working_day.startsWith(thisMonth)).length,
      resignations: exits.filter((e) => e.exit_type === "resignation").length,
      terminations: exits.filter((e) => e.exit_type === "termination").length,
    };
  }, [exits]);

  return {
    exits,
    filtered,
    loading,
    stats,
    statusTypes,
    searchQuery, setSearchQuery,
    filterExitType, setFilterExitType,
    filterDateFrom, setFilterDateFrom,
    filterDateTo,   setFilterDateTo,
    filterBranch, setFilterBranch,
    filterWorkLocation, setFilterWorkLocation,
    filterDivision, setFilterDivision,
    filterDept, setFilterDept,
    filterRole, setFilterRole,
    filterEmployeeType, setFilterEmployeeType,
    filterEmployeeLevel, setFilterEmployeeLevel,
    branches, workLocations, departments, divisions, positions, employeeTypes, employeeLevels,
    loadData,
  };
}

function normalizeStatuses(value: unknown): ExitStatusTypeSetting[] {
  if (!Array.isArray(value)) return DEFAULT_EXIT_STATUS_TYPES;
  return value.filter((item): item is { name: string; status?: string; color?: string } => Boolean(item && typeof item.name === "string" && item.name.trim())).map((item) => ({
    name: item.name.trim(),
    status: item.status === "inactive" ? "inactive" : "active",
    color: /^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color! : DEFAULT_EXIT_STATUS_TYPES.find((defaultItem) => defaultItem.name.toLowerCase() === item.name.trim().toLowerCase())?.color || "#64748b",
  }));
}
