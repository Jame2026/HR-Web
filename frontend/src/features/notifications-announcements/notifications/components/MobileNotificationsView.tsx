import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { Notification } from "../types";
import { relativeTime, isToday } from "../notificationUtils";
import { stripEmojis } from "@/shared/lib/stripEmojis";
import { getUiLocale } from "@/i18n/locale";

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

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(getUiLocale("en-US"), { hour: "2-digit", minute: "2-digit" });
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(getUiLocale("en-US"), { day: "numeric", month: "long", year: "numeric" });
}

interface NotificationGroup {
  label: string;
  items: Notification[];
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

  const groups: NotificationGroup[] = useMemo(() => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const today: Notification[] = [];
    const yday: Notification[] = [];
    const olderMap = new Map<string, Notification[]>();

    notifications.forEach((n) => {
      const d = new Date(n.created_at);
      if (isToday(d, now)) today.push(n);
      else if (isToday(d, yesterday)) yday.push(n);
      else {
        const key = formatDateLabel(n.created_at);
        if (!olderMap.has(key)) olderMap.set(key, []);
        olderMap.get(key)!.push(n);
      }
    });

    const result: NotificationGroup[] = [];
    if (today.length) result.push({ label: "Today", items: today });
    if (yday.length) result.push({ label: "Yesterday", items: yday });
    olderMap.forEach((items, label) => result.push({ label, items }));
    return result;
  }, [notifications]);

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

        <h1 className="text-lg font-bold text-foreground font-sans">{$ui("Notifications")}</h1>

        <div className="flex items-center gap-1">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-semibold text-primary dark:text-sky-400 hover:underline px-2 py-1 cursor-pointer"
            >
              {$ui("Read All")}
            </button>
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

      <div className="px-4 py-2">
        {notifications.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center text-slate-300 dark:text-foreground text-2xl mb-3">
              <i className="ri-notification-off-line" />
            </div>
            <p className="text-sm font-semibold text-foreground">{$ui("No notifications")}</p>
            <p className="text-xs text-muted-foreground mt-1">{$ui("You're all caught up!")}</p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="py-2">
              <h2 className="text-xs font-semibold text-muted-foreground mb-2 px-1 font-sans">{$ui(group.label)}</h2>
              <div className="space-y-1">
                {group.items.map((n) => {
                  const style = getCategoryIconConfig(n.title, n.message, n.source, n.type);
                  const isMenuOpen = activeMenuId === n.id;
                  const navigable = isNavigable ? isNavigable(n) : false;

                  return (
                    <div key={n.id} className="relative">
                      <button
                        type="button"
                        aria-label={$ui(stripEmojis(n.title))}
                        onClick={() => onOpenNotification(n)}
                        className={`w-full py-3 pl-2 pr-10 flex items-start gap-3.5 text-left transition-colors rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer active:bg-accent/40 ${!n.is_read ? "bg-blue-50/40 dark:bg-sky-950/30" : "hover:bg-accent/40"}`}
                      >
                        <span className={`w-11 h-11 rounded-xl ${style.bg} ${style.color} inline-flex items-center justify-center text-xl shrink-0 shadow-2xs`}>
                          <i className={style.icon} />
                        </span>

                        <span className="flex-1 min-w-0 block">
                          <span className="flex items-center gap-2">
                            <span className={`text-[14px] leading-tight block ${!n.is_read ? "font-bold text-foreground" : "font-semibold text-foreground"}`}>
                              {$ui(stripEmojis(n.title))}
                            </span>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-primary dark:bg-sky-400 shrink-0 shadow-2xs" />}
                          </span>
                          <span className="block text-[12.5px] text-muted-foreground leading-relaxed mt-1 line-clamp-2">
                            {$ui(stripEmojis(n.message)) || relativeTime(n.created_at)}
                          </span>
                        </span>

                        <span className="shrink-0 flex items-center gap-1.5 pt-0.5">
                          <span className="text-[11px] text-muted-foreground font-medium font-sans">{formatTime(n.created_at)}</span>
                          {navigable && <i className="ri-arrow-right-s-line text-slate-300 text-sm" />}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveMenuId(isMenuOpen ? null : n.id)}
                        className="absolute right-1.5 top-3 w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
                        aria-label={$ui("More options")}
                        aria-expanded={isMenuOpen}
                      >
                        <i className="ri-more-2-fill text-sm" />
                      </button>

                      {isMenuOpen && (
                        <div
                          ref={menuRef}
                          className="absolute right-2 top-12 z-40 w-64 bg-white dark:bg-card border border-border rounded-2xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left select-none ring-1 ring-black/10 dark:ring-white/10"
                        >
                          <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-extrabold text-xs text-foreground truncate">
                                {$ui(stripEmojis(n.title))}
                              </span>
                              {!n.is_read && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-primary border border-blue-200/80 shrink-0">
                                  {$ui("Unread")}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider shrink-0">
                              {$ui("Actions")}
                            </span>
                          </div>

                          <div className="p-1 space-y-0.5">
                            {navigable && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenuId(null);
                                  onOpenNotification(n);
                                }}
                                className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                              >
                                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                  <i className="ri-eye-line text-sm" />
                                </div>
                                <span className="whitespace-nowrap font-medium text-foreground">{$ui("View")}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMarkRead(n.id);
                                setActiveMenuId(null);
                              }}
                              className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                            >
                              <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                <i className={`text-sm ${n.is_read ? "ri-mail-unread-line" : "ri-check-double-line"}`} />
                              </div>
                              <span className="whitespace-nowrap font-medium text-foreground">
                                {n.is_read ? $ui("Mark unread") : $ui("Mark as read")}
                              </span>
                            </button>

                            <div className="my-1 border-t border-border" />

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteNotification(n.id);
                                setActiveMenuId(null);
                              }}
                              className="w-full px-2.5 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                            >
                              <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                <i className="ri-delete-bin-line text-sm" />
                              </div>
                              <span className="whitespace-nowrap font-semibold text-rose-600 dark:text-rose-400">{$ui("Delete")}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
});