/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useMemo, useEffect, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import type { BranchInfo, BranchContextType } from "./branchTypes";
import { useBranchData } from "./useBranchData";
import {
  computeIsSuperAdmin,
  computeIsBranchAdmin,
  computeIsHrDivision,
  computeSelectedBranchId,
} from "./branchContextUtils";

export type { BranchInfo, BranchContextType };

const BranchContext = createContext<BranchContextType | undefined>(undefined);

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { role, isSuperAdmin: isSuperRole, isAdmin } = usePermissions();
  const { branches, loading, userBranchId, userBranchName, userSiteId, userSiteName, fetchBranches } = useBranchData(user?.email);

  const [storedBranchId, setStoredBranchId] = useState<string>(() => localStorage.getItem("hrm_selected_branch_id") || "");

  const isSuperAdmin = useMemo(() => computeIsSuperAdmin(isSuperRole, role), [isSuperRole, role]);
  const isBranchAdmin = useMemo(() => computeIsBranchAdmin(isSuperAdmin, isAdmin, role), [isSuperAdmin, role, isAdmin]);
  const isHrDivision = useMemo(() => computeIsHrDivision(isSuperAdmin, role, userBranchName, userSiteName), [userBranchName, userSiteName, role, isSuperAdmin]);

  const selectedBranchId = useMemo(
    () => computeSelectedBranchId(isBranchAdmin, isSuperAdmin, isHrDivision, userBranchId, storedBranchId, branches),
    [isBranchAdmin, isSuperAdmin, isHrDivision, userBranchId, storedBranchId, branches]
  );

  const setSelectedBranchId = useCallback((id: string) => {
    const found = branches.find((b) => b.id === id);
    const bName = id === "all" ? "All Branches" : (found?.name || "");
    if (typeof window !== "undefined" && bName) localStorage.setItem("hrm_selected_branch_name", bName);
    if (isSuperAdmin || isHrDivision) {
      setStoredBranchId(id);
      localStorage.setItem("hrm_selected_branch_id", id);
      return;
    }
    if (branches.some((b) => b.id === id && (b.id === userBranchId || b.branch_id === userBranchId))) {
      setStoredBranchId(id);
      localStorage.setItem("hrm_selected_branch_id", id);
    }
  }, [isSuperAdmin, isHrDivision, branches, userBranchId]);

  const effectiveBranchId = useMemo(() => {
    if (selectedBranchId === "all") return null;
    if (selectedBranchId?.startsWith("site:")) {
      return branches.find((b) => b.id === selectedBranchId)?.branch_id || null;
    }
    return selectedBranchId || null;
  }, [selectedBranchId, branches]);

  const selectedSiteId = useMemo(() => (selectedBranchId?.startsWith("site:") ? selectedBranchId.substring(5) : null), [selectedBranchId]);
  const targetBranch = useMemo(() => ((isSuperAdmin || isHrDivision) ? effectiveBranchId : userBranchId), [isSuperAdmin, isHrDivision, effectiveBranchId, userBranchId]);

  const visibleBranches = useMemo(() => {
    if (isSuperAdmin || isHrDivision) return branches.filter((b) => !b.is_site);
    return branches.filter((b) => (b.id === userBranchId || b.branch_id === userBranchId) && !b.is_site);
  }, [isSuperAdmin, isHrDivision, branches, userBranchId]);

  const isPartnerBranchBlocked = useMemo(() => ((isSuperAdmin || isHrDivision) ? false : !userBranchId), [isSuperAdmin, isHrDivision, userBranchId]);

  const effectiveBranchName = useMemo(() => {
    if (selectedBranchId === "all") return "All Branches";
    if (!effectiveBranchId) return "Select Branch";
    return branches.find((b) => b.id === selectedBranchId)?.name || userSiteName || userBranchName || "Selected Branch";
  }, [effectiveBranchId, selectedBranchId, branches, userSiteName, userBranchName]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (effectiveBranchName) localStorage.setItem("hrm_selected_branch_name", effectiveBranchName);
      localStorage.setItem("hrm_is_hr_division", isHrDivision ? "true" : "false");
    }
  }, [effectiveBranchName, isHrDivision]);

  const refreshBranches = useCallback(async () => {
    await fetchBranches(true);
  }, [fetchBranches]);

  const value = useMemo(() => ({
    branches, visibleBranches, loading, userBranchId, userBranchName, userSiteId, userSiteName,
    selectedBranchId, setSelectedBranchId, effectiveBranchId, effectiveBranchName, selectedSiteId,
    targetBranch, isPartnerBranchBlocked, isPartnerBranch: isPartnerBranchBlocked,
    isSuperAdmin, isAdmin, isBranchAdmin, isHrDivision, isBranchScoped: Boolean(effectiveBranchId),
    refreshBranches,
  }), [
    branches, visibleBranches, loading, userBranchId, userBranchName, userSiteId, userSiteName,
    selectedBranchId, setSelectedBranchId, effectiveBranchId, effectiveBranchName, selectedSiteId,
    targetBranch, isPartnerBranchBlocked, isSuperAdmin, isAdmin, isBranchAdmin, isHrDivision, refreshBranches
  ]);

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranchScope() {
  const context = useContext(BranchContext);
  if (!context) {
    return {
      branches: [], visibleBranches: [], loading: false, userBranchId: null, userBranchName: null,
      userSiteId: null, userSiteName: null, selectedBranchId: "", setSelectedBranchId: () => {},
      effectiveBranchId: null, effectiveBranchName: "", selectedSiteId: null, targetBranch: null,
      isPartnerBranchBlocked: false, isPartnerBranch: false, isSuperAdmin: false, isAdmin: false,
      isBranchAdmin: false, isHrDivision: false, isBranchScoped: false, refreshBranches: async () => {},
    };
  }
  return context;
}

export const useBranch = useBranchScope;
