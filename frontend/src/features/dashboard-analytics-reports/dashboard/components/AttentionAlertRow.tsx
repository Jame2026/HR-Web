import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { LiveStats } from "../types";

interface AttentionAlertRowProps {
  stats: LiveStats;
  can: (module: string) => boolean;
}

export const AttentionAlertRow = memo(function AttentionAlertRow({
  stats,
  can,
}: AttentionAlertRowProps) {
  const $ui = useAppUiText();
  const showLeave = can("leave");
  const showOnboarding = can("onboarding");
  const showNotifications = can("notifications");

  if (!showLeave && !showOnboarding && !showNotifications) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-6">
      {showLeave && (
        <Link
          to="/leave"
          className="bg-card border border-border hover:border-warning/40 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex items-center gap-3.5"
        >
          <div className="size-10 rounded-xl bg-warning/10 text-warning flex items-center justify-center shrink-0">
            <i className="ri-time-line text-lg" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-black text-foreground tabular-nums">{stats.leavePending}</p>
            <p className="text-[11px] font-semibold text-muted-foreground truncate">
              {stats.leavePending === 1 ? $ui("leave request awaiting review") : $ui("leave requests awaiting review")}
            </p>
          </div>
        </Link>
      )}

      {showOnboarding && (
        <Link
          to="/onboarding"
          className="bg-card border border-border hover:border-primary/40 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex items-center gap-3.5"
        >
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <i className="ri-user-add-line text-lg" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-black text-foreground tabular-nums">{stats.onboardingPending}</p>
            <p className="text-[11px] font-semibold text-muted-foreground truncate">
              {stats.onboardingPending === 1 ? $ui("onboarding case in progress") : $ui("onboarding cases in progress")}
            </p>
          </div>
        </Link>
      )}

      {showNotifications && (
        <Link
          to="/notifications"
          className="bg-card border border-border hover:border-destructive/40 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex items-center gap-3.5"
        >
          <div className="size-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
            <i className="ri-notification-3-line text-lg" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-black text-foreground tabular-nums">{stats.notificationsUnread}</p>
            <p className="text-[11px] font-semibold text-muted-foreground truncate">
              {stats.notificationsUnread === 1 ? $ui("unread notification") : $ui("unread notifications")}
            </p>
          </div>
        </Link>
      )}
    </div>
  );
});
