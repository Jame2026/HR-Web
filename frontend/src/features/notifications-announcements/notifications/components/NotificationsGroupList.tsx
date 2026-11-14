import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Notification, NotificationGroup } from "../types";
import { NotificationCard } from "./NotificationCard";

interface NotificationsGroupListProps {
  groups: NotificationGroup[];
  isNavigable: (n: Notification) => boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onOpenNotification: (n: Notification) => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
}

export const NotificationsGroupList = memo(function NotificationsGroupList({
  groups,
  isNavigable,
  selectedIds,
  onToggleSelect,
  onOpenNotification,
  onMarkRead,
  onDeleteNotification,
}: NotificationsGroupListProps) {
  const $ui = useAppUiText();
  if (groups.length === 0) return null;

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div
          key={group.label}
          className="bg-white rounded-xl border border-border shadow-2xs overflow-hidden"
        >
          {/* Section Group Header */}
          <div className="bg-muted px-3.5 py-2 border-b border-border flex items-center justify-between">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              {$ui(group.label)}
            </p>
            <span className="text-[10px] font-semibold text-muted-foreground bg-slate-200/60 px-1.5 py-0.2 rounded-full">
              {group.items.length}
            </span>
          </div>

          {/* List of Notification Rows */}
          <div className="divide-y divide-border">
            {group.items.map((n) => (
              <NotificationCard
                key={n.id}
                notification={n}
                isNavigable={isNavigable(n)}
                isSelected={selectedIds ? selectedIds.has(n.id) : false}
                onToggleSelect={onToggleSelect}
                onOpenNotification={onOpenNotification}
                onMarkRead={onMarkRead}
                onDeleteNotification={onDeleteNotification}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});
