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
    <section className="rounded-2xl border border-slate-100 bg-card p-4 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border">
      <h2 className="mb-4 text-sm font-bold text-foreground">{tx("Quick access")}</h2>
      <nav aria-label={tx("Quick actions")} className="grid grid-cols-4 gap-x-2 gap-y-4">
        {actions.map((action) => (
          <Link
            key={action.id}
            to={action.to}
            title={tx(action.label)}
            className="flex min-w-0 flex-col items-center gap-2 rounded-lg px-0.5 py-1.5 text-center transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-slate-100 dark:hover:bg-muted/60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f4f5fb] text-slate-600 dark:bg-muted dark:text-primary">
              <i aria-hidden="true" className={`${action.icon} text-lg`} />
            </span>
            <span className="w-full truncate text-[10px] font-medium leading-tight text-slate-600 dark:text-slate-300">
              {tx(action.label)}
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
