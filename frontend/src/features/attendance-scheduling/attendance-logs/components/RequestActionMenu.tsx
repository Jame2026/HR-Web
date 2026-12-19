import { useUiText } from "@/hooks/useUiText";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

interface MenuProps {
  overtime?: boolean;
  isActioning?: boolean;
  onView?: () => void;
  onVoid?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onDelete?: () => void;
}

export function RequestActionMenu({ overtime, isActioning, onView, onVoid, onApprove, onReject, onDelete }: Readonly<MenuProps>) {
  const $ui = useUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  const decisionItems = [
    { select: onVoid, label: overtime ? "Void this overtime request" : "Void this time request", icon: "ri-file-forbid-line" },
    { select: onApprove, label: overtime ? "Approve this overtime request" : "Approve this time request", icon: "ri-checkbox-circle-line" },
    { select: onReject, label: overtime ? "Reject this overtime request" : "Reject this time request", icon: "ri-close-circle-line" },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" title={$ui("Actions")} aria-label={$ui("Actions")}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[60] min-w-56 rounded-lg bg-card shadow-lg">
        <DropdownMenuItem disabled={!onView} onSelect={onView} className={itemClass}>
          <i className="ri-eye-line text-base" aria-hidden="true" />{$ui(overtime ? "View this overtime request" : "View this time request")}
        </DropdownMenuItem>
        {decisionItems.map(({ select, label, icon }) => (
          <DropdownMenuItem key={label} disabled={!select} onSelect={select} className={itemClass}>
            <i className={`${icon} text-base`} aria-hidden="true" />{$ui(label)}
          </DropdownMenuItem>
        ))}
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={isActioning} onSelect={onDelete}
              className={`${itemClass} text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-950/40`}>
              <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui(overtime ? "Delete this overtime request" : "Delete this time request")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
