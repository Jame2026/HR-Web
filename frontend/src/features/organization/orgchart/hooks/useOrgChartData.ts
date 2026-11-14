import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import type { Employee, Branch } from "../types";

export function useOrgChartData() {
  const { role, isAdmin } = usePermissions();
  const { userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const canEditManager = (isAdmin || Boolean(role?.employees_manage)) && !isPartnerBranchBlocked;

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  const requestVersion = useRef(0);

  const loadEmployees = useCallback(async () => {
    const version = ++requestVersion.current;
    if (isPartnerBranchBlocked || !targetBranch) {
      setEmployees([]);
      setBranches([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    setEmployees([]);
    setBranches([]);
    try {
      const [empData, branchData] = await Promise.all([
        api.get<Employee[]>(`/employees/directory?branchId=${encodeURIComponent(targetBranch)}`),
        api.get<Branch[]>("/reference/branches"),
      ]);
      if (version !== requestVersion.current) return;
      setEmployees([...empData].sort((a, b) => (a.department || "").localeCompare(b.department || "") || (a.first_name || "").localeCompare(b.first_name || "")));
      setBranches(branchData.filter((branch) => branch.id === targetBranch));
    } catch (error) {
      if (version !== requestVersion.current) return;
      toast(appUiText("Could not load organization chart"), error instanceof Error ? error.message : appUiText("Please try again."), "error");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    void loadEmployees();
    return () => { requestVersion.current += 1; };
  }, [loadEmployees]);

  return {
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    canEditManager,
    employees,
    branches,
    loading,
    loadEmployees,
  };
}
