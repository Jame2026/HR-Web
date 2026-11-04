import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import { MODULES, EMPLOYEE_SCOPED_MODULES } from "../constants";
import type { ReportConfig, ReportRow } from "../types";

export function useReportsData() {
  const { isSuperAdmin, isBranchAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [searchParams, setSearchParams] = useSearchParams();
  const paramMod = searchParams.get("module");
  const [activeModule, setActiveModuleState] = useState(
    paramMod && MODULES.some((m) => m.id === paramMod) ? paramMod : "shifts"
  );

  const [dateFrom, setDateFrom] = useState(searchParams.get("from") || "");
  const [dateTo, setDateTo] = useState(searchParams.get("to") || "");

  useEffect(() => {
    const mod = searchParams.get("module");
    if (mod && MODULES.some((m) => m.id === mod)) {
      setActiveModuleState(mod);
    }
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    if (fromParam !== null) setDateFrom(fromParam);
    if (toParam !== null) setDateTo(toParam);
  }, [searchParams]);

  const setActiveModule = useCallback(
    (modId: string) => {
      setActiveModuleState(modId);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("module", modId);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const [recordStatus, setRecordStatus] = useState<"all" | "active" | "deleted">("all");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState(() => userBranchName || "");

  useEffect(() => {
    setBranchFilter(userBranchName || "");
  }, [userBranchName]);

  const [departments, setDepartments] = useState<string[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [reportData, setReportData] = useState<ReportRow[]>([]);
  const [reportColumns, setReportColumns] = useState<string[]>([]);

  useEffect(() => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setDepartments([]);
      setBranches([]);
      return;
    }

<<<<<<< HEAD
    let cancelled = false;
    void api.get<{ departments: string[] }>(`/analytics/report-filters?branchId=${encodeURIComponent(targetBranch)}`)
      .then(({ departments }) => {
        if (!cancelled) setDepartments(departments);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Failed to load report filters", error);
          setDepartments([]);
        }
=======
    supabase
      .from("employees")
      .select("department")
      .eq("branch_id", targetBranch)
      .eq("status", "active")
      .then(({ data }) => {
        setDepartments(
          [...new Set<string>((data || []).map((r: { department?: string }) => r.department).filter((department): department is string => typeof department === "string" && department.length > 0))].sort()
        );
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      });

    if (userBranchName) {
      setBranches([userBranchName]);
    }
    return () => { cancelled = true; };
  }, [isPartnerBranchBlocked, targetBranch, userBranchName]);

  const isEmployeeScoped = EMPLOYEE_SCOPED_MODULES.has(activeModule);
  const isNameScoped = isEmployeeScoped && activeModule !== "headcount";
  const isDateScoped = activeModule !== "headcount";

  const reportConfig: ReportConfig = useMemo(
    () => ({
      module: activeModule,
      branchId: targetBranch,
      dateFrom,
      dateTo,
      employeeSearch,
      departmentFilter,
      branchFilter,
      recordStatus,
    }),
    [
      activeModule,
      targetBranch,
      dateFrom,
      dateTo,
      employeeSearch,
      departmentFilter,
      branchFilter,
      recordStatus,
    ]
  );

  const handleDataReady = useCallback((rows: ReportRow[], cols: string[]) => {
    setReportData(rows);
    setReportColumns(cols);
  }, []);

  return {
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    activeModule,
    setActiveModule,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    recordStatus,
    setRecordStatus,
    employeeSearch,
    setEmployeeSearch,
    departmentFilter,
    setDepartmentFilter,
    branchFilter,
    setBranchFilter,
    departments,
    branches,
    reportData,
    reportColumns,
    isEmployeeScoped,
    isNameScoped,
    isDateScoped,
    reportConfig,
    handleDataReady,
  };
}
