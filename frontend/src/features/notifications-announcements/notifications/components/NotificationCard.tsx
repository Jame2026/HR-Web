import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Notification } from "../types";
import { TYPE_CONFIG, SOURCE_LABELS, getCanonicalEventBadge } from "../constants";
import { relativeTime } from "../notificationUtils";
import { stripEmojis } from "@/shared/lib/stripEmojis";

interface NotificationCardProps {
  notification: Notification;
  isNavigable: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  onOpenNotification: (n: Notification) => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
}

export const NotificationCard = memo(function NotificationCard({
  notification,
  isNavigable,
  isSelected = false,
  onToggleSelect,
  onOpenNotification,
  onMarkRead,
  onDeleteNotification,
}: NotificationCardProps) {
  const $ui = useAppUiText();
  const cfg = TYPE_CONFIG[notification.type] || TYPE_CONFIG.info;
  const canonicalBadge = getCanonicalEventBadge(notification.title, notification.message);
  const cleanTitle = stripEmojis(notification.title);
  const cleanMessage = stripEmojis(notification.message);

  return (
    <div
      onClick={() => onOpenNotification(notification)}
      className={`group flex items-start gap-2.5 sm:gap-3 p-3 sm:p-3.5 transition-colors relative ${
        isNavigable ? "cursor-pointer" : "cursor-default"
      } ${
        isSelected
          ? "bg-blue-50/60"
          : !notification.is_read
          ? "bg-blue-50/15 hover:bg-blue-50/30"
          : "bg-white hover:bg-accent"
      }`}
    >
      {/* Checkbox & Unread Dot */}
      <div className="flex items-center gap-2 shrink-0 pt-0.5" onClick={(e) => e.stopPropagation()}>
        {onToggleSelect && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(notification.id)}
            className="w-3.5 h-3.5 rounded text-primary border-input focus:ring-primary cursor-pointer"
          />
        )}
        <div className="w-1.5 h-1.5 flex items-center justify-center">
          {!notification.is_read && (
            <span className="w-1.5 h-1.5 rounded-full bg-primary" title={$ui("Unread")} />
          )}
        </div>
      </div>

      {/* Category Icon */}
      <div className={`w-7 h-7 rounded-lg ${cfg.bg} flex items-center justify-center shrink-0 mt-0.5`}>
        <i className={`${cfg.icon} ${cfg.text} text-xs`} />
      </div>

      {/* Notification Text Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p
            className={`text-xs ${
              !notification.is_read ? "font-semibold text-foreground" : "font-medium text-foreground"
            }`}
          >
            {$ui(cleanTitle)}
          </p>
          {canonicalBadge && (
            <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border flex items-center gap-1 ${canonicalBadge.color}`}>
              <i className={`${canonicalBadge.icon} text-[10px]`} />
              <span>{$ui(canonicalBadge.label)}</span>
            </span>
          )}
          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-muted text-foreground border border-border">
            {SOURCE_LABELS[notification.source] || notification.source}
          </span>
        </div>

        <p className={`text-xs mt-1 leading-relaxed ${!notification.is_read ? "text-foreground" : "text-muted-foreground"}`}>
          {$ui(cleanMessage)}
        </p>

        <p className="text-[10px] text-muted-foreground mt-1 font-medium">
          {$ui(relativeTime(notification.created_at))}
        </p>
      </div>

      {/* Row Inline Actions */}
      <div className="flex items-center gap-1 shrink-0 pt-0.5" onClick={(e) => e.stopPropagation()}>
        {!notification.is_read && (
          <button
            onClick={() => onMarkRead(notification.id)}
            className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-accent transition-colors cursor-pointer"
            title={$ui("Mark as read")}
          >
            <i className="ri-mail-open-line text-xs" />
          </button>
        )}
        <button
          onClick={() => onDeleteNotification(notification.id)}
          className="p-1 rounded text-muted-foreground hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          title={$ui("Delete")}
        >
          <i className="ri-delete-bin-line text-xs" />
        </button>
        {isNavigable && (
          <i className="ri-arrow-right-s-line text-slate-300 group-hover:text-muted-foreground text-sm transition-colors" />
        )}
      </div>
    </div>
  );
});
