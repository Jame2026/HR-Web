import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import { getNotificationTarget } from "../notificationRoutes";
import { clearAllUnreadNotifications } from "./useUnreadNotifications";
import type { Notification } from "../types";
import { asResult } from "@/shared/api/recordLookups";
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
    const { error } = await asResult(api.post(`/notifications/${id}/read`));
    if (error) {
      toast(appUiText("Error"), error.message, "error");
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
    toast(appUiText("All read"), appUiText("All notifications have been marked as read."), "success");
  }, [visibleNotifs, setNotifs, userId]);

  const markSelectedRead = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await asResult(api.post("/notifications/read", { ids: ids }));
    if (error) {
      toast(appUiText("Error"), error.message, "error");
      return;
    }
    const idSet = new Set(ids);
    setNotifs((prev) => prev.map((n) => (idSet.has(n.id) ? { ...n, is_read: true } : n)));
    toast(appUiText("Marked as read"), appUiText("{{value0}} notification{{value1}} marked as read.", { value0: (ids.length), value1: (ids.length > 1 ? "s" : "") }), "success");
  }, [setNotifs]);

  const deleteNotification = useCallback(async (id: string) => {
    const { error } = await asResult(api.post("/notifications/delete", { ids: [id] }));
    if (error) {
      toast(appUiText("Error"), error.message, "error");
      return;
    }
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  }, [setNotifs]);

  const deleteSelected = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await asResult(api.post("/notifications/delete", { ids: ids }));
    if (error) {
      toast(appUiText("Error"), error.message, "error");
      return;
    }
    const idSet = new Set(ids);
    setNotifs((prev) => prev.filter((n) => !idSet.has(n.id)));
    toast(appUiText("Deleted"), appUiText("{{value0}} notification{{value1}} deleted.", { value0: (ids.length), value1: (ids.length > 1 ? "s" : "") }), "success");
  }, [setNotifs]);

  const openNotification = useCallback((n: Notification) => {
    if (!n.is_read) markRead(n.id);
    const target = getNotificationTarget(n.source, n.entity_id, n.title, n.message);
    if (target && (target.module === "leave" || target.module === "approval_flow" || target.module === "asset-requests" || can(target.module))) navigate(target.path);
  }, [markRead, can, navigate]);

  const isNavigable = useCallback((n: Notification) => {
    const target = getNotificationTarget(n.source, n.entity_id, n.title, n.message);
    return Boolean(target) && (target.module === "leave" || target.module === "approval_flow" || target.module === "asset-requests" || can(target.module));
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
