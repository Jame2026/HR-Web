import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { usePermissions } from "@/features/auth";

interface MobileQuickShortcutsCardProps {
  onNavigateTab: (tab: string) => void;
  onNavigatePath: (path: string) => void;
}

export const MobileQuickShortcutsCard = memo(function MobileQuickShortcutsCard({
  onNavigateTab, onNavigatePath,
}: MobileQuickShortcutsCardProps) {
  const tx = useUiText();
  const { can } = usePermissions();
  const shortcuts = [
    { id: "leave", label: "Ask Leave", icon: "ri-calendar-event-line", action: () => onNavigatePath("/leave"), visible: can("leave") },
    { id: "attendance", label: "My Attendance", icon: "ri-fingerprint-line", action: () => onNavigateTab("attendance"), visible: true },
    { id: "payslips", label: "My Payslips", icon: "ri-wallet-3-line", action: () => onNavigateTab("payslips"), visible: true },
    { id: "announcements", label: "Announcement", icon: "ri-megaphone-line", action: () => onNavigatePath("/announcements"), visible: can("announcements") },
    { id: "meeting-rooms", label: "Booking Room", icon: "ri-door-open-line", action: () => onNavigatePath("/meeting-rooms"), visible: can("meeting-rooms") },
    { id: "training", label: "Training", icon: "ri-graduation-cap-line", action: () => onNavigatePath("/training"), visible: can("training") },
    { id: "assignments", label: "Daily Report", icon: "ri-edit-box-line", action: () => onNavigateTab("daily-report"), visible: true },
  ].filter((item) => item.visible);

  return (
    <section aria-label={tx("Quick Actions")} className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold text-foreground">{tx("Quick Actions")}</h2>
      <div className="grid grid-cols-2 min-[400px]:grid-cols-3 lg:grid-cols-4 gap-2">
        {shortcuts.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.action}
            className="group flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg px-2 py-3 text-center hover:bg-accent transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary group-hover:bg-primary/15">
              <i aria-hidden="true" className={`${item.icon} text-xl`} />
            </span>
            <span className="text-sm font-medium leading-relaxed text-foreground">{tx(item.label)}</span>
          </button>
        ))}
      </div>
    </section>
  );
});
