import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { Notification } from "../types";
import { relativeTime } from "../notificationUtils";
import { stripEmojis } from "@/shared/lib/stripEmojis";

interface MobileNotificationsViewProps {
  notifications: Notification[];
  unreadCount: number;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  onOpenNotification: (n: Notification) => void;
  isNavigable?: (n: Notification) => boolean;
}

function getCategoryIconConfig(title: string, message: string, source: string, type: string) {
  const c = `${title} ${message} ${source}`.toLowerCase();
  if (c.includes("mission")) {
    return { icon: "ri-plane-line", color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-950/50" };
  }
  if (c.includes("attendance") || source === "attendance") {
    return { icon: "ri-fingerprint-line", color: "text-primary dark:text-sky-300", bg: "bg-blue-50 dark:bg-sky-950/50" };
  }
  if (c.includes("update") || c.includes("version") || source === "system") {
    return { icon: "ri-restart-line", color: "text-emerald-500 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/50" };
  }
  if (c.includes("offer") || c.includes("announcement") || source === "announcements") {
    return { icon: "ri-megaphone-line", color: "text-orange-500 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-950/50" };
  }
  if (c.includes("leave") || source === "leave" || c.includes("holiday")) {
    return { icon: "ri-calendar-event-line", color: "text-primary dark:text-sky-300", bg: "bg-blue-50 dark:bg-sky-950/50" };
  }
  if (c.includes("task") || c.includes("report") || source === "tasks") {
    return { icon: "ri-task-line", color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-950/50" };
  }
  if (type === "warning" || c.includes("urgent")) {
    return { icon: "ri-error-warning-line", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/50" };
  }
  if (type === "error") {
    return { icon: "ri-close-circle-line", color: "text-rose-600 dark:text-rose-400", bg: "bg-rose-50 dark:bg-rose-950/50" };
  }
  return { icon: "ri-notification-3-line", color: "text-primary dark:text-sky-300", bg: "bg-[#EEF3FA] dark:bg-slate-800" };
}

export const MobileNotificationsView = memo(function MobileNotificationsView({
  notifications,
  unreadCount,
  onRefresh,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onOpenNotification,
  isNavigable,
}: MobileNotificationsViewProps) {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenuId(null);
    }
    if (activeMenuId) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [activeMenuId]);

  return (
    <div className="min-h-screen bg-white text-foreground pb-24 font-sans selection:bg-blue-100 transition-colors">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-border px-4 py-3.5 flex items-center justify-between transition-colors">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:bg-accent active:scale-95 transition-all cursor-pointer -ml-1"
          aria-label={$ui("Go back")}
        >
          <i className="ri-arrow-left-line text-xl" />
        </button>

        <h1 className="text-sm font-bold tracking-widest text-foreground uppercase">{$ui("NOTIFICATIONS")}</h1>

        <div className="flex items-center gap-1">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-semibold text-primary dark:text-sky-400 hover:underline px-2 py-1 cursor-pointer"
            >{$ui("Read All")}</button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:bg-accent transition-colors cursor-pointer"
              title={$ui("Refresh")}
            >
              <i className="ri-refresh-line text-lg" />
            </button>
          )}
        </div>
      </header>

      <div className="px-4 py-3 divide-y divide-border">
        {notifications.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center text-slate-300 dark:text-foreground text-2xl mb-3">
              <i className="ri-notification-off-line" />
            </div>
            <p className="text-sm font-semibold text-foreground">{$ui("No notifications")}</p>
            <p className="text-xs text-muted-foreground mt-1">{$ui("You're all caught up!")}</p>
          </div>
        ) : (
          notifications.map((n) => {
            const style = getCategoryIconConfig(n.title, n.message, n.source, n.type);
            const isMenuOpen = activeMenuId === n.id;
            const navigable = isNavigable ? isNavigable(n) : false;

            return (
              <div
                key={n.id}
                onClick={() => onOpenNotification(n)}
                className={`py-4 flex items-start gap-3.5 relative transition-colors ${navigable ? "cursor-pointer active:bg-accent/40" : ""} ${
                  !n.is_read ? "bg-blue-50/25 dark:bg-sky-950/30 -mx-4 px-4 rounded-xl" : ""
                }`}
              >
                <div className={`w-10 h-10 rounded-full ${style.bg} ${style.color} flex items-center justify-center text-lg shrink-0 mt-0.5 shadow-2xs`}>
                  <i className={style.icon} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className={`text-[14px] leading-tight ${!n.is_read ? "font-bold text-foreground" : "font-semibold text-foreground"}`}>
                      {$ui(stripEmojis(n.title))}
                    </h2>
                    {!n.is_read && <span className="w-2 h-2 rounded-full bg-primary dark:bg-sky-400 shrink-0 shadow-2xs" />}
                  </div>
                  <p className="text-[12.5px] text-muted-foreground leading-relaxed mt-1">{$ui(stripEmojis(n.message))}</p>
                  <p className="text-[11px] text-muted-foreground mt-1.5 font-medium">{$ui(relativeTime(n.created_at))}</p>
                </div>

                <div className="relative shrink-0 pt-0.5 flex items-center gap-1">
                  {navigable && <i className="ri-arrow-right-s-line text-slate-300 text-sm" />}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMenuId(isMenuOpen ? null : n.id);
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
                    aria-label={$ui("More options")}
                  >
                    <i className="ri-more-2-fill text-lg" />
                  </button>

                  {isMenuOpen && (
                    <div
                      ref={menuRef}
                      className="absolute right-0 top-8 z-40 w-36 bg-white rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.6)] border border-border py-1 text-left animate-in fade-in zoom-in-95 duration-100"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkRead(n.id);
                          setActiveMenuId(null);
                        }}
                        className="w-full px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <i className="ri-check-line text-muted-foreground" />
                        <span>{n.is_read ? $ui("Mark unread") : $ui("Mark as read")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNotification(n.id);
                          setActiveMenuId(null);
                        }}
                        className="w-full px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer transition-colors border-t border-slate-50 dark:border-slate-800"
                      >
                        <i className="ri-delete-bin-line text-rose-400" />
                        <span>{$ui("Delete")}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});
