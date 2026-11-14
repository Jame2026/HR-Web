import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";

interface NotificationsHeaderProps {
  realtimeEnabled: boolean;
  unreadCount: number;
  onRefresh: () => void;
  onMarkAllRead: () => void;
}

export const NotificationsHeader = memo(function NotificationsHeader({
  realtimeEnabled,
  unreadCount,
  onRefresh,
  onMarkAllRead,
}: NotificationsHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-5">
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
          <span>{$ui("Portal")}</span>
          <span className="text-slate-300">/</span>
          <span className="text-foreground">{$ui("Notifications")}</span>
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Notifications")}</h1>
          {realtimeEnabled && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />{$ui("Live")}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-auto">
        <Link
          to="/settings"
          title={$ui("Notification preferences")}
          className="p-2 bg-white border border-border hover:bg-accent text-muted-foreground hover:text-foreground rounded-lg sm:rounded-xl shadow-2xs transition-all cursor-pointer"
        >
          <i className="ri-settings-4-line text-sm w-4 h-4 flex items-center justify-center" />
        </Link>
        <button
          onClick={onRefresh}
          title={$ui("Refresh")}
          className="p-2 bg-white border border-border hover:bg-accent text-muted-foreground hover:text-foreground rounded-lg sm:rounded-xl shadow-2xs transition-all cursor-pointer"
        >
          <i className="ri-refresh-line text-sm w-4 h-4 flex items-center justify-center" />
        </button>
        <button
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary text-primary-foreground px-3 py-2 rounded-lg sm:rounded-xl text-xs font-semibold transition-all shadow-2xs cursor-pointer active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none whitespace-nowrap"
        >
          <i className="ri-mail-open-line text-xs" />
          <span>{$ui("Mark All Read")}</span>
        </button>
      </div>
    </div>
  );
});
