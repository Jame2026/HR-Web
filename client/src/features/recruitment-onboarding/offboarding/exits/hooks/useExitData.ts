import { useState, useCallback, useEffect, useMemo } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import type { EmployeeExit } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { api } from "@/shared/lib/apiClient";
import { DEFAULT_EXIT_STATUS_TYPES, type ExitStatusTypeSetting } from "../settings/types";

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
      const records = ((data as any[]) || []).map(parseExitRow);
      const employeesWithExit = new Set(records.map((exit) => exit.employee_id).filter(Boolean));
      const recoverableStatuses = new Set([
        "inactive", "suspended", "deactivated", "exited", "blacklisted",
        ...configuredStatuses.filter((item) => item.status === "active").map((item) => item.name.toLowerCase().replace(/[\s-]+/g, "_")),
      ]);
      const recoverable = employees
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
    return exits.filter((ex) => {
      const empName = `${ex.employees?.last_name ?? ""} ${ex.employees?.first_name ?? ""}`.toLowerCase();
      const buName = (ex.employees?.branches?.name ?? "").toLowerCase();
      const q = searchQuery.trim().toLowerCase();
      if (q && !empName.includes(q) && !ex.employee_id?.toLowerCase().includes(q) && !buName.includes(q)) return false;
      if (filterExitType !== "all" && ex.exit_type !== filterExitType) return false;
      if (filterDateFrom && ex.last_working_day < filterDateFrom) return false;
      if (filterDateTo   && ex.last_working_day > filterDateTo)   return false;
      return true;
    });
  }, [exits, searchQuery, filterExitType, filterDateFrom, filterDateTo]);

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
