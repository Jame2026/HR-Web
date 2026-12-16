import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { TimeRequest } from "../../types";
import type { TimeRequestDecision } from "./TimeRequestDecisionDialog";

interface Props {
  request: TimeRequest;
  canApprove: boolean;
  isActioning: boolean;
  onDecision: (request: TimeRequest, action: TimeRequestDecision) => void;
  onViewDetails?: (request: TimeRequest) => void;
  /** Set only for users allowed to delete; opens the delete confirmation. */
  onDelete?: (request: TimeRequest) => void;
}

const decisionItems = [
  { action: "void", label: "Void this time request", icon: "ri-file-forbid-line" },
  { action: "approve", label: "Approve this time request", icon: "ri-checkbox-circle-line" },
  { action: "reject", label: "Reject this time request", icon: "ri-close-circle-line" },
] as const;

export const TimeRequestRowActionMenu = memo(function TimeRequestRowActionMenu({ request, canApprove, isActioning, onDecision, onViewDetails, onDelete }: Readonly<Props>) {
  const $ui = useUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  const canDecide = request.status === "pending" && canApprove && !isActioning;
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
        <DropdownMenuItem disabled={!onViewDetails} onSelect={() => onViewDetails?.(request)} className={itemClass}>
          <i className="ri-eye-line text-base" aria-hidden="true" />{$ui("View this time request")}
        </DropdownMenuItem>
        {decisionItems.map(({ action, label, icon }) => (
          <DropdownMenuItem key={action} disabled={!canDecide} onSelect={() => onDecision(request, action)} className={itemClass}>
            <i className={`${icon} text-base`} aria-hidden="true" />{$ui(label)}
          </DropdownMenuItem>
        ))}
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={isActioning} onSelect={() => onDelete(request)}
              className={`${itemClass} text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-950/40`}>
              <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui("Delete this time request")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
