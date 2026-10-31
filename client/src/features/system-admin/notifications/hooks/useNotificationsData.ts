import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { useAuth } from "@/context/AuthContext";
import { useBranchScope } from "@/context/BranchContext";
import type { Notification } from "../types";

export function useNotificationsData() {
  const { user } = useAuth();
  const { isSuperAdmin, isBranchAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeEnabled, setRealtimeEnabled] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user?.id || isPartnerBranchBlocked || !targetBranch) {
      setNotifs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // The server returns the caller's personal notifications plus company-wide and own-branch broadcasts.
    const { data } = await asResult(api.get<Notification[]>("/notifications?limit=100"));
    setNotifs(((data || []) as Notification[]).filter((n) => !n.branch_id || n.branch_id === targetBranch));
    setLoading(false);
  }, [user?.id, isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    if (!user?.id || isPartnerBranchBlocked || !targetBranch) {
      setNotifs([]);
      setLoading(false);
      return;
    }
    loadNotifications();

    // Poll instead of subscribing to Supabase Realtime.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadNotifications();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [user?.id, isPartnerBranchBlocked, targetBranch, loadNotifications]);

  return {
    user,
    notifs,
    setNotifs,
    loading,
    realtimeEnabled,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    targetBranch,
    loadNotifications,
  };
}
