import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import type { ITAsset, ITTicket, Employee, Branch } from "../types";

interface ITManagementDataResponse {
  assets: ITAsset[];
  tickets: ITTicket[];
  employees: Employee[];
  branches: Branch[];
}

export function useITData() {
  const { isSuperAdmin, isBranchAdmin, userBranchId, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [assets, setAssets] = useState<ITAsset[]>([]);
  const [tickets, setTickets] = useState<ITTicket[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (targetBranch && !isPartnerBranchBlocked) params.set("branchId", targetBranch);
      const data = await api.get<ITManagementDataResponse>(`/it/management-data${params.size ? `?${params}` : ""}`);
      setBranches(data.branches);
      if (isPartnerBranchBlocked || !targetBranch) {
        setAssets([]);
        setTickets([]);
        setEmployees([]);
      } else {
        setAssets(data.assets);
        setTickets(data.tickets);
        setEmployees(data.employees);
      }
    } catch (err) {
      console.error("Failed to load IT data:", err);
    } finally {
      setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    loadData();
    const refreshTimer = window.setInterval(() => void loadData(), 30_000);
    return () => window.clearInterval(refreshTimer);
  }, [loadData]);

  return {
    isSuperAdmin,
    isBranchAdmin,
    isPartnerBranchBlocked,
    userBranchId,
    targetBranch,
    assets,
    setAssets,
    tickets,
    setTickets,
    employees,
    branches,
    loading,
    loadData,
  };
}
