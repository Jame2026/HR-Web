import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { memo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useClickOutside } from "./useClickOutside";
import type { NotificationRow } from "./types";
import { stripEmojis } from "@/shared/lib/stripEmojis";
import { formatDMY } from "@/features/employees-hr";

interface NotificationDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  previewNotifs: NotificationRow[];
  unreadCount: number;
  onOpen: (n: NotificationRow) => void;
}

const TYPE_DOT: Record<NotificationRow["type"], string> = {
  info:    "bg-sky-400",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  error:   "bg-red-400",
};

/**
 * Notification bell + dropdown panel.
 *
 * React.memo'd — only re-renders when previewNotifs, unreadCount, or open changes.
 */
const NotificationDropdown = memo(function NotificationDropdown({
  open,
  onOpenChange,
  previewNotifs,
  unreadCount,
  onOpen,
}: NotificationDropdownProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside([containerRef], () => onOpenChange(false));

  const handleButtonClick = () => {
    // On mobile screens (< 768px), navigate directly to the full notification screen
    if (window.innerWidth < 768) {
      navigate("/notifications");
      onOpenChange(false);
    } else {
      onOpenChange(!open);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        id="topbar-notif-btn"
        type="button"
        onClick={handleButtonClick}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
        aria-label={tx("Notifications")}
        aria-expanded={open}
      >
        <AppIcon aria-hidden="true" className="ri-notification-3-line text-[22px]" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-2xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div data-motion="popover" className="absolute right-0 top-full mt-2 w-80 bg-popover text-popover-foreground rounded-2xl shadow-2xl border border-border overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[13px] font-bold text-foreground">{tx("Notifications")}</span>
            <Link
              to="/notifications"
              className="text-[11px] text-primary dark:text-sky-400 font-semibold hover:underline"
              onClick={() => onOpenChange(false)}
            >
              {tx("View All")}
            </Link>
          </div>

          {/* Notification list */}
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-slate-800/60">
            {previewNotifs.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">{tx("You're all caught up")}</p>
            ) : (
              previewNotifs.map((n) => (
                <button
                  key={n.id}
                  onClick={() => onOpen(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-accent transition-colors cursor-pointer ${
                    !n.is_read ? "bg-primary/5 dark:bg-sky-950/30" : ""
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${TYPE_DOT[n.type] ?? "bg-gray-300 dark:bg-slate-600"}`} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[12px] ${!n.is_read ? "font-bold text-foreground" : "font-medium text-foreground"}`}>
                        {$ui(stripEmojis(n.title))}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                        {$ui(stripEmojis(n.message))}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1 font-medium">
                        {$ui(formatDMY(n.created_at))}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default NotificationDropdown;
