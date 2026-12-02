import { useUiText } from "@/hooks/useUiText";
import { Link } from "react-router-dom";
import { usePermissions } from "@/features/auth";

interface QuickAction {
  id: string;
  label: string;
  icon: string;
  to: string;
  module?: string;
}

/** Existing routes only; each tile is shown when the user can open that module. */
const ACTIONS: QuickAction[] = [
  { id: "working-outside", label: "Working Outside", icon: "ri-map-pin-time-line", to: "/working-outside", module: "working-outside" },
  { id: "leave", label: "Ask Leave", icon: "ri-calendar-event-line", to: "/leave", module: "leave" },
  { id: "attendance", label: "Attendance", icon: "ri-fingerprint-line", to: "/self-service?tab=attendance" },
  { id: "announcements", label: "Announcement", icon: "ri-megaphone-line", to: "/announcements", module: "announcements" },
  { id: "meeting-rooms", label: "Booking Room", icon: "ri-door-open-line", to: "/meeting-rooms", module: "meeting-rooms" },
  { id: "training", label: "Training", icon: "ri-graduation-cap-line", to: "/training", module: "training" },
  { id: "missions", label: "Assignments", icon: "ri-edit-box-line", to: "/missions", module: "missions" },
];

export function MobileQuickActions() {
  const tx = useUiText();
  const { can } = usePermissions();
  const actions = ACTIONS.filter((action) => !action.module || can(action.module as Parameters<typeof can>[0]));
  if (actions.length === 0) return null;

  return (
    <nav
      aria-label={tx("Quick actions")}
      className="grid grid-cols-3 overflow-hidden rounded-2xl border border-slate-100 bg-card shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border [&>*:nth-child(3n)]:border-r-0 [&>*:nth-last-child(-n+3)]:border-b-0"
    >
      {actions.map((action) => (
        <Link
          key={action.id}
          to={action.to}
          className="flex min-h-[104px] flex-col items-center justify-center gap-2.5 border-b border-r border-slate-100 px-1.5 py-4 text-center transition-colors hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:border-border dark:hover:bg-muted/60"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#1e3a8a] dark:bg-muted dark:text-primary">
            <i aria-hidden="true" className={`${action.icon} text-xl`} />
          </span>
          <span className="text-xs font-semibold leading-tight text-foreground">{tx(action.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
