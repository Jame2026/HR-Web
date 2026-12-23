import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { alertStackClasses } from "@/components/alerts";
import { useAuth, usePermissions } from "@/features/auth";
import { useUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import { api } from "@/shared/lib/apiClient";
import { stripEmojis } from "@/shared/lib/stripEmojis";
import { canShowSystemNotification, useUnreadNotifications, type UnreadRow } from "../hooks/useUnreadNotifications";
import { getNotificationTarget } from "../notificationRoutes";
import { isApprovalRequired, readAlertedIds, saveAlertedIds, selectNewAlerts } from "../popupAlerts";

const MAX_VISIBLE = 3;
const AUTO_CLOSE_MS = 10000;
const SLIDE_OUT_MS = 240;

export function NotificationPopups() {
  const $ui = useUiText();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { can } = usePermissions();
  const { rows, dismissUnread } = useUnreadNotifications();
  const [popups, setPopups] = useState<UnreadRow[]>([]);
  const alertedRef = useRef<{ userId: string; ids: Set<string> } | null>(null);
  const userId = user?.id;

  const close = useCallback((id: string) => {
    setPopups((current) => current.filter((row) => row.id !== id));
  }, []);

  const open = useCallback((row: UnreadRow) => {
    close(row.id);
    dismissUnread(row.id);
    void api.post(`/notifications/${encodeURIComponent(row.id)}/read`).catch((error) => {
      console.error("Failed to mark notification as read:", error);
    });
    const target = getNotificationTarget(row.source, row.entity_id, row.title, row.message);
    const allowed = target && (target.module === "leave" || target.module === "approval_flow" || can(target.module));
    navigate(allowed ? target.path : "/notifications");
  }, [can, close, dismissUnread, navigate]);

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!userId) {
      setPopups([]);
      return;
    }
    const remembered = alertedRef.current?.userId === userId ? alertedRef.current.ids : [];
    const alertedIds = new Set([...readAlertedIds(userId), ...remembered]);
    const fresh = selectNewAlerts(rows, userId, alertedIds, Date.now());
    fresh.forEach((row) => alertedIds.add(row.id));
    alertedRef.current = { userId, ids: alertedIds };
    if (fresh.length) saveAlertedIds(userId, alertedIds);

    const unreadIds = new Set(rows.filter((row) => row.recipient_user_id === userId).map((row) => row.id));
    setPopups((current) => {
      const kept = current.filter((row) => unreadIds.has(row.id));
      return fresh.length || kept.length !== current.length ? [...fresh, ...kept] : current;
    });

    if (document.visibilityState !== "hidden" || !canShowSystemNotification()) return;
    fresh.slice(0, MAX_VISIBLE).forEach((row) => {
      try {
        const alert = new Notification($ui(stripEmojis(row.title)), {
          body: $ui(stripEmojis(row.message ?? "")), icon: "/favicon.png", tag: row.id,
        });
        alert.onclick = () => {
          window.focus();
          alert.close();
          openRef.current(row);
        };
      } catch (error) {
        console.error("Failed to show system notification:", error);
      }
    });
  }, [rows, userId, $ui]);

  const [leaving, setLeaving] = useState<UnreadRow[]>([]);
  useEffect(() => {
    if (popups.length) {
      setLeaving(popups);
      return;
    }
    const timer = window.setTimeout(() => setLeaving([]), SLIDE_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [popups]);

  const isLeaving = !popups.length;
  const shown = isLeaving ? leaving : popups;
  const visible = shown.slice(0, MAX_VISIBLE);
  const hiddenCount = shown.length - visible.length;
  if (!visible.length) return null;

  return (
    <div
      inert={isLeaving}
      data-leaving={isLeaving}
      className={cn(alertStackClasses("top"), "notification-popups z-[9998] md:top-[calc(var(--app-topbar-height,0px)+12px)]")}
    >
      <section
        data-motion="none"
        aria-label={$ui("Notifications")}
        className="pointer-events-auto divide-y divide-border overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-md"
      >
        {visible.map((row) => (
          <NotificationPopup key={row.id} row={row} onOpen={open} onClose={close} />
        ))}
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setPopups([]);
              navigate("/notifications");
            }}
            className="w-full cursor-pointer px-4 py-2.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {$ui("View All")} (+{hiddenCount})
          </button>
        )}
      </section>
    </div>
  );
}

interface NotificationPopupProps {
  row: UnreadRow;
  onOpen: (row: UnreadRow) => void;
  onClose: (id: string) => void;
}

function NotificationPopup({ row, onOpen, onClose }: Readonly<NotificationPopupProps>) {
  const $ui = useUiText();
  const needsApproval = isApprovalRequired(row);
  const time = new Date(row.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  useEffect(() => {
    if (needsApproval) return;
    const timer = window.setTimeout(() => onClose(row.id), AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [needsApproval, onClose, row.id]);

  return (
    <div role="status" className="flex items-start gap-2 py-3 pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-5 text-foreground">
          {$ui(stripEmojis(row.title.replace("Approval Flow: ", "")))}
        </p>
        {row.message && (
          <p className="line-clamp-2 break-words text-[13px] leading-5 text-muted-foreground">{$ui(stripEmojis(row.message))}</p>
        )}
        <p className="mt-1.5 flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => onOpen(row)}
            className="cursor-pointer font-semibold text-primary hover:underline"
          >
            {needsApproval ? $ui("Review") : $ui("View")}
          </button>
          <span className="text-muted-foreground">{time}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={() => onClose(row.id)}
        aria-label={$ui("Close")}
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <i aria-hidden="true" className="ri-close-line text-base" />
      </button>
    </div>
  );
}
