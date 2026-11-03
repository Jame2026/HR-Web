import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import { canSeeNotification } from "@/lib/notificationRoutes";

/** Only what the badge needs — the full row is fetched by whoever renders a list. */
interface UnreadRow {
  id: string;
  source: string;
  recipient_user_id: string | null;
  branch_id: string | null;
}

// ---------------------------------------------------------------------------
// Shared store. The sidebar, top bar and bottom nav are all mounted at once,
// so a per-component polling loop would mean three requests racing to
// show three different numbers. One store, one polling loop, one number.
// ---------------------------------------------------------------------------
let sharedRows: UnreadRow[] = [];
let sharedUserId: string | null = null;
let sharedBranchId: string | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let subscriberCount = 0;
const listeners = new Set<(rows: UnreadRow[]) => void>();

function publish(next: UnreadRow[]) {
  sharedRows = next;
  listeners.forEach((notify) => notify(sharedRows));
}

export function clearAllUnreadNotifications() {
  publish([]);
}

export function refreshUnreadNotifications() {
  if (sharedUserId) {
    loadUnread(sharedUserId);
  }
}

let inFlightUnreadPromise: Promise<void> | null = null;
let lastUnreadFetchKey = "";
let lastUnreadFetchTime = 0;

/**
 * Fetches only unread rows, so the count covers the whole backlog rather than
 * whatever fits in a capped page of recent notifications.
 */
async function loadUnread(userId: string) {
  if (lastUnreadFetchKey === userId && Date.now() - lastUnreadFetchTime < 15000) {
    return;
  }
  if (inFlightUnreadPromise) return inFlightUnreadPromise;

  inFlightUnreadPromise = (async () => {
    try {
      const data = await api.get<UnreadRow[]>("/notifications?unread=true&limit=100");
      if (sharedUserId !== userId) return; // signed-in user changed mid-flight
      lastUnreadFetchKey = userId;
      lastUnreadFetchTime = Date.now();
      publish(data);
    } catch (error) {
      console.error("loadUnread error:", error);
    } finally {
      inFlightUnreadPromise = null;
    }
  })();

  return inFlightUnreadPromise;
}

// A backgrounded tab can miss polling intervals; re-sync on return so
// the badge never sits on a stale number.
function handleVisibility() {
  if (document.visibilityState === "visible" && sharedUserId) loadUnread(sharedUserId);
}

function disconnect() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  document.removeEventListener("visibilitychange", handleVisibility);
  sharedUserId = null;
  sharedBranchId = null;
  // NOTE: Do NOT reset lastUnreadFetchKey / lastUnreadFetchTime here.
  // They are reset by connect() only when the signed-in user changes,
  // so same-user branch switches don't bypass the 8-second throttle
  // and fire a redundant network request.
  publish([]);
}

function connect(userId: string, branchId: string | null) {
<<<<<<< HEAD
  if (sharedUserId === userId && sharedBranchId === branchId) return;
=======
  if (sharedUserId === userId && sharedBranchId === branchId && pollTimer) return;
>>>>>>> c1e7d4fb (fix code)
  // Only invalidate the fetch throttle when the signed-in user changes.
  // A branch switch for the same user should re-use any recent fetch.
  const userChanged = sharedUserId !== userId;
  disconnect();
  if (userChanged) {
    lastUnreadFetchKey = "";
    lastUnreadFetchTime = 0;
  }
  sharedUserId = userId;
  sharedBranchId = branchId;

  document.addEventListener("visibilitychange", handleVisibility);
  loadUnread(userId);
  pollTimer = setInterval(() => {
    if (document.visibilityState === "visible") loadUnread(userId);
  }, 20000);
}

/**
 * The single source of truth for the unread bell badge, so the sidebar, top bar
 * and bottom nav can never disagree with each other or with the Notifications
 * page. Two rules decide whether a notification counts, matching that page:
 *
 *  1. Recipient scope — a personal notification (recipient_user_id set) counts
 *     only for that user; broadcasts (null) are candidates for everyone.
 *  2. Module access — a broadcast about a module this role can't open is noise
 *     it can't act on, so it doesn't count. Personal ones always count.
 */
export function useUnreadNotifications() {
  const { user } = useAuth();
  const { can, loading: permsLoading } = usePermissions();
  const { targetBranch, loading: branchLoading } = useBranchScope();
  const [rows, setRows] = useState<UnreadRow[]>(sharedRows);

  useEffect(() => {
    const userId = user?.id;
    if (!userId || branchLoading) {
      if (!userId) setRows([]);
      return;
    }

    listeners.add(setRows);
    subscriberCount++;
    connect(userId, targetBranch || null);
    setRows(sharedRows);

    return () => {
      listeners.delete(setRows);
      subscriberCount--;
      if (subscriberCount === 0) disconnect();
    };
  }, [user?.id, targetBranch, branchLoading]);

  const unreadCount = useMemo(() => {
    // Until permissions resolve, `can` denies everything — showing 0 briefly
    // beats flashing a wrong number that then jumps.
    if (permsLoading) return 0;
    return rows.filter((n) => {
      if (targetBranch && n.branch_id && n.branch_id !== targetBranch) return false;
      return n.recipient_user_id === user?.id || canSeeNotification(n.source, can);
    }).length;
  }, [rows, can, permsLoading, user?.id, targetBranch]);

  /**
   * Drop one notification from the badge right away, for callers that just
   * marked it read. The next poll reconciles this as well — this only removes
   * the round-trip delay.
   */
  const dismissUnread = useCallback((id: string) => {
    publish(sharedRows.filter((n) => n.id !== id));
  }, []);

  return { unreadCount, dismissUnread };
}
