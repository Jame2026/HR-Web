import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import type { Notification, NotificationType } from "../types";
import { TYPE_CONFIG, SOURCE_LABELS, getCanonicalEventBadge } from "../constants";
import { relativeTime } from "../notificationUtils";
import { stripEmojis } from "@/shared/lib/stripEmojis";

const TYPE_ICONS: Record<NotificationType, typeof InformationCircleIcon> = {
  success: CheckCircleIcon,
  warning: ExclamationTriangleIcon,
  error: XCircleIcon,
  info: InformationCircleIcon,
};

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
  const TypeIcon = TYPE_ICONS[notification.type] || InformationCircleIcon;
  const canonicalBadge = getCanonicalEventBadge(notification.title, notification.message);
  const cleanTitle = stripEmojis(notification.title);
  const cleanMessage = stripEmojis(notification.message);

  return (
    <div
      onClick={() => onOpenNotification(notification)}
      className={`group flex items-start gap-3 sm:gap-3.5 p-3.5 sm:p-4 transition-colors relative ${
        isNavigable ? "cursor-pointer" : "cursor-default"
      } ${
        isSelected
          ? "bg-blue-50/60"
          : !notification.is_read
          ? "bg-blue-50/15 hover:bg-blue-50/30"
          : "bg-white hover:bg-accent"
      }`}
    >
      {/* Checkbox (only when selection handler is provided) */}
      {onToggleSelect && (
        <div className="flex items-center shrink-0 pt-2" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(notification.id)}
            className="w-4 h-4 rounded text-primary border-input focus:ring-primary cursor-pointer"
          />
        </div>
      )}

      {/* Category Icon with top-right red unread dot */}
      <div className={`relative w-9 h-9 rounded-lg ${cfg.bg} flex items-center justify-center shrink-0 mt-0.5`}>
        <TypeIcon className={`w-5 h-5 ${cfg.text}`} aria-hidden="true" />
        {!notification.is_read && (
          <span
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-1 ring-white"
            title={$ui("Unread")}
          />
        )}
      </div>

      {/* Notification Text Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p
            className={`text-sm ${
              !notification.is_read ? "font-semibold text-foreground" : "font-medium text-foreground"
            }`}
          >
            {$ui(cleanTitle)}
          </p>
          {canonicalBadge && (
            <span className={`text-xs font-semibold px-2 py-0.5 rounded border flex items-center gap-1 ${canonicalBadge.color}`}>
              <i className={`${canonicalBadge.icon} text-xs`} />
              <span>{$ui(canonicalBadge.label)}</span>
            </span>
          )}
          <span className="text-xs font-medium px-2 py-0.5 rounded bg-muted text-foreground border border-border">
            {SOURCE_LABELS[notification.source] || notification.source}
          </span>
        </div>

        <p className={`text-sm mt-1 leading-relaxed ${!notification.is_read ? "text-foreground" : "text-muted-foreground"}`}>
          {$ui(cleanMessage)}
        </p>

        <p className="text-xs text-muted-foreground mt-1.5 font-medium">
          {$ui(relativeTime(notification.created_at))}
        </p>
      </div>

      {/* Row Inline Actions */}
      <div className="flex items-center gap-1 shrink-0 pt-0.5" onClick={(e) => e.stopPropagation()}>
        {!notification.is_read && (
          <button
            onClick={() => onMarkRead(notification.id)}
            className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-accent transition-colors cursor-pointer"
            title={$ui("Mark as read")}
          >
            <i className="ri-mail-open-line text-base" />
          </button>
        )}
        <button
          onClick={() => onDeleteNotification(notification.id)}
          className="p-1.5 rounded text-muted-foreground hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          title={$ui("Delete")}
        >
          <i className="ri-delete-bin-line text-base" />
        </button>
        {isNavigable && (
          <i className="ri-arrow-right-s-line text-slate-300 group-hover:text-muted-foreground text-base transition-colors" />
        )}
      </div>
    </div>
  );
});
