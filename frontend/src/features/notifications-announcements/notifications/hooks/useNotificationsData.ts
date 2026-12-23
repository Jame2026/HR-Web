import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { asResult } from "@/shared/api/recordLookups";
import { useAuth } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import type { Notification } from "../types";

export function useNotificationsData() {
  const { user } = useAuth();
  const { userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeEnabled] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user?.id || isPartnerBranchBlocked) {
      setNotifs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await asResult(api.get<Notification[]>("/notifications?limit=100"));
    setNotifs(((data || []) as Notification[]).filter((n) =>
      n.recipient_user_id === user.id || !n.branch_id || !targetBranch || n.branch_id === targetBranch
    ));
    setLoading(false);
  }, [user?.id, isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    if (!user?.id || isPartnerBranchBlocked) {
      setNotifs([]);
      setLoading(false);
      return;
    }
    loadNotifications();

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
