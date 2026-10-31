import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import { getNotificationTarget } from "@/lib/notificationRoutes";
import { clearAllUnreadNotifications } from "@/hooks/useUnreadNotifications";
import type { Notification } from "../types";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { api } from "@/shared/lib/apiClient";

interface UseNotificationsMutationsProps {
  setNotifs: React.Dispatch<React.SetStateAction<Notification[]>>;
  visibleNotifs: Notification[];
  can: (module: string) => boolean;
  userId?: string;
}

export function useNotificationsMutations({
  setNotifs,
  visibleNotifs,
  can,
  userId,
}: UseNotificationsMutationsProps) {
  const navigate = useNavigate();

  const markRead = useCallback(async (id: string) => {
    const { error } = await asResult(api.patch(`/notifications/${id}/read`));
    if (error) {
      toast("Error", error.message, "error");
      return;
    }
    setNotifs((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  }, [setNotifs]);

  const markAllRead = useCallback(async () => {
    const unreadIds = visibleNotifs.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length > 0) {
      await asResult(api.post("/notifications/read", { ids: unreadIds }));
    }
    if (userId) {
      await asResult(api.post("/notifications/read", { all: true }));
    }

    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    clearAllUnreadNotifications();
    toast("All read", "All notifications have been marked as read.", "success");
  }, [visibleNotifs, setNotifs, userId]);

  const markSelectedRead = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await asResult(api.post("/notifications/read", { ids: ids }));
    if (error) {
      toast("Error", error.message, "error");
      return;
    }
    const idSet = new Set(ids);
    setNotifs((prev) => prev.map((n) => (idSet.has(n.id) ? { ...n, is_read: true } : n)));
    toast("Marked as read", `${ids.length} notification${ids.length > 1 ? "s" : ""} marked as read.`, "success");
  }, [setNotifs]);

  const deleteNotification = useCallback(async (id: string) => {
    const { error } = await asResult(api.post("/notifications/delete", { ids: [id] }));
    if (error) {
      toast("Error", error.message, "error");
      return;
    }
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  }, [setNotifs]);

  const deleteSelected = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await asResult(api.post("/notifications/delete", { ids: ids }));
    if (error) {
      toast("Error", error.message, "error");
      return;
    }
    const idSet = new Set(ids);
    setNotifs((prev) => prev.filter((n) => !idSet.has(n.id)));
    toast("Deleted", `${ids.length} notification${ids.length > 1 ? "s" : ""} deleted.`, "success");
  }, [setNotifs]);

  const openNotification = useCallback((n: Notification) => {
    if (!n.is_read) markRead(n.id);
    const target = getNotificationTarget(n.source, n.entity_id, n.title, n.message);
    if (target && (target.module === "leave" || can(target.module))) navigate(target.path);
  }, [markRead, can, navigate]);

  const isNavigable = useCallback((n: Notification) => {
    const target = getNotificationTarget(n.source, n.entity_id, n.title, n.message);
    return Boolean(target) && (target.module === "leave" || can(target.module));
  }, [can]);

  return {
    markRead,
    markAllRead,
    markSelectedRead,
    deleteNotification,
    deleteSelected,
    openNotification,
    isNavigable,
  };
}
