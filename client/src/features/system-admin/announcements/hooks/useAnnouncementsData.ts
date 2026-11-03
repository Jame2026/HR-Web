import { useState, useCallback, useEffect, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useBranchScope } from "@/context/BranchContext";
import type { Announcement } from "../types";

export function useAnnouncementsData(canManage: boolean) {
  const { user } = useAuth();
  const { targetBranch, isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptedUrgentIds, setAcceptedUrgentIds] = useState<Set<string>>(new Set());

  const mustAcceptUrgentAnnouncements = !canManage && !isPartnerBranchBlocked;

  const loadAnnouncements = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setAnnouncements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await api.get<Announcement[]>(`/announcements?branchId=${encodeURIComponent(targetBranch)}`);
      setAnnouncements(data);
    } catch (error) {
      console.error("Failed to load announcements", error);
    } finally {
      setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  const loadAcceptedUrgent = useCallback(async () => {
    if (!user?.id || !mustAcceptUrgentAnnouncements) {
      setAcceptedUrgentIds(new Set());
      return;
    }
    try {
      const ids = await api.get<string[]>("/announcements/acknowledgements");
      setAcceptedUrgentIds(new Set(ids));
    } catch (error) {
      console.error("Failed to load announcement acknowledgements", error);
    }
  }, [user?.id, mustAcceptUrgentAnnouncements]);

  useEffect(() => {
    loadAnnouncements();
    loadAcceptedUrgent();

    const refresh = window.setInterval(() => {
      void loadAnnouncements();
      void loadAcceptedUrgent();
    }, 30_000);
    return () => window.clearInterval(refresh);
  }, [loadAnnouncements, loadAcceptedUrgent]);

  // Aggregate Metrics
  const activeCount = announcements.length;
  const urgentCount = useMemo(() => announcements.filter((a) => a.priority === "urgent" || a.priority === "high").length, [announcements]);
  const pinnedCount = useMemo(() => announcements.filter((a) => a.pinned).length, [announcements]);
  const totalViews = useMemo(() => announcements.reduce((s, a) => s + (a.view_count || 0), 0), [announcements]);

  return {
    announcements,
    setAnnouncements,
    loading,
    acceptedUrgentIds,
    setAcceptedUrgentIds,
    mustAcceptUrgentAnnouncements,
    activeCount,
    urgentCount,
    pinnedCount,
    totalViews,
    targetBranch,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    loadAnnouncements,
  };
}
