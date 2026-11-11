import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useUnreadNotifications } from "@/features/notifications-announcements";
import { getNotificationTarget, canSeeNotification } from "@/features/notifications-announcements";
import { toast } from "@/components/Toast";
import type { NotificationRow } from "./types";
import { useGlobalSearch } from "./useGlobalSearch";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";

/**
 * Encapsulates ALL state, effects, and handlers for the TopBar.
 * The four sub-components (MobileDrawer, GlobalSearch, NotificationDropdown,
 * ProfileDropdown) receive only the props they need — each memoized with
 * React.memo — so the component tree re-renders as little as possible.
 */
export function useTopBar() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { can, isAdmin, isBranchAdmin, role } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { unreadCount, dismissUnread } = useUnreadNotifications();

  // ── Derived identity ────────────────────────────────────────────────────────
  const canOpenRecycleBin = Boolean(user);

  // Prefer the HR employee record (source of truth) over auth session metadata,
  // which can drift (e.g. invite flow setting display_name to a role title).
  const displayName =
    (myEmployee && (myEmployee.display_name?.trim() || myEmployee.full_name?.trim() || formatKhmerFullName(myEmployee))) ||
    (user?.user_metadata?.display_name as string) ||
    user?.email?.split("@")[0] ||
    "HR Admin";

  // Source of truth is the employee profile in the database.
  // Never fall back to stale auth user_metadata while loading or when avatar is unset,
  // which causes double-fetching or showing stale Google/invite avatars on refresh.
  const avatarUrl = myEmployee?.avatar_url || undefined;

  // ── Dropdown open/close state ───────────────────────────────────────────────
  const [menuOpen,    setMenuOpen]    = useState(false);
  const [notifOpen,   setNotifOpen]   = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // ── Notifications ───────────────────────────────────────────────────────────
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);

  // Lazy-load notifications only when the user opens the notification dropdown
  useEffect(() => {
    if (!notifOpen || !user?.id) return;
    let active = true;
    const load = async () => {
      try {
        const data = await api.get<NotificationRow[]>("/notifications?limit=40");
        if (active) setNotifs(data);
      } catch (error) {
        console.error("Failed to load notifications:", error);
      }
    };
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [notifOpen, user?.id]);

  const visibleNotifs = useMemo(
    () => notifs.filter((n) => n.recipient_user_id === user?.id || canSeeNotification(n.source, can)),
    [notifs, can, user?.id]
  );
  const previewNotifs = useMemo(() => visibleNotifs.slice(0, 6), [visibleNotifs]);

  const markRead = useCallback(async (id: string) => {
    dismissUnread(id);
    await api.patch(`/notifications/${encodeURIComponent(id)}/read`);
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }, [dismissUnread]);

  const openNotification = useCallback((n: NotificationRow) => {
    if (!n.is_read) markRead(n.id);
    setNotifOpen(false);
    const target = getNotificationTarget(n.source, n.entity_id, n.title, n.message);
    if (target && (target.module === "leave" || can(target.module))) navigate(target.path);
  }, [markRead, can, navigate]);

  // ── Auth ────────────────────────────────────────────────────────────────────
  const handleLogout = useCallback(async () => {
    await logout();
    setProfileOpen(false);
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  // ── Global Search ───────────────────────────────────────────────────────────
  const search = useGlobalSearch(can);

  return {
    // Auth / identity
    user,
    displayName,
    avatarUrl,
    can,
    isAdmin,
    isBranchAdmin,
    canOpenRecycleBin,
    handleLogout,
    // Dropdown toggles
    menuOpen, setMenuOpen,
    notifOpen, setNotifOpen,
    profileOpen, setProfileOpen,
    // Notifications
    previewNotifs,
    unreadCount,
    markRead,
    openNotification,
    // Search
    ...search,
  };
}
