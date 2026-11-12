import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import type { Tool, Employee, ToolAssignment, ToolUsage } from "../types";

interface ToolsDataResponse {
  tools: Tool[];
  employees: Employee[];
  assignments: ToolAssignment[];
  usages: ToolUsage[];
}

export function useToolsData() {
  const { isSuperAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [tools, setTools] = useState<Tool[]>([]);
  const [assignments, setAssignments] = useState<ToolAssignment[]>([]);
  const [usages, setUsages] = useState<ToolUsage[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setTools([]);
      setAssignments([]);
      setUsages([]);
      setEmployees([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({ branchId: targetBranch });
      const data = await api.get<ToolsDataResponse>(`/tools?${params.toString()}`);
      setTools(data.tools);
      setAssignments(data.assignments);
      setUsages(data.usages);
      setEmployees(data.employees);
    } catch (error) {
      console.error("Failed to load tools data:", error);
      setTools([]);
      setAssignments([]);
      setUsages([]);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    tools,
    assignments,
    usages,
    employees,
    loading,
    loadData,
  };
}
