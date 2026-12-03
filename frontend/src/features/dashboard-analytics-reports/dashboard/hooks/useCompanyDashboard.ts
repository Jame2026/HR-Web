import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";

export function useCompanyDashboard() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const { isPartnerBranchBlocked, userBranchName, userBranchId, effectiveBranchId } = useBranchScope();

  const [fabOpen, setFabOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);

  // Kept so branch-scoped consumers can re-derive a scope if sections return.
  void (effectiveBranchId || userBranchId);

  // Close FAB on outside click
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (fabRef.current && !fabRef.current.contains(e.target as Node)) {
      setFabOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleClickOutside]);

  return {
    user,
    can,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    fabOpen,
    setFabOpen,
    fabRef,
  };
}
