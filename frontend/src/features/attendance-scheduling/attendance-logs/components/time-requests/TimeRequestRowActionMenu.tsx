import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { TimeRequest } from "../../types";

interface TimeRequestRowActionMenuProps {
  request: TimeRequest;
  canApprove: boolean;
  isSuperAdmin?: boolean;
  isActioning: boolean;
  onApprove: (r: TimeRequest) => void;
  onRequestReject: (r: TimeRequest) => void;
  onDelete?: (r: TimeRequest) => void;
  onViewDetails?: (r: TimeRequest) => void;
}

/**
 * Show pending decisions when allowed and deletion for super admins with a delete callback.
 */
export const TimeRequestRowActionMenu = memo(function TimeRequestRowActionMenu({ request, canApprove, isSuperAdmin, isActioning, onApprove, onRequestReject, onDelete, onViewDetails }: TimeRequestRowActionMenuProps) {
  const $ui = useUiText();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" title={$ui("Actions")} aria-label={$ui("Actions")}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[60] w-44 rounded-lg bg-card py-1.5 shadow-lg">
        <DropdownMenuItem onSelect={() => onViewDetails?.(request)} className="cursor-pointer gap-2 text-xs">
          <i className="ri-eye-line text-sm text-sky-600" aria-hidden="true" />{$ui("View Details")}
        </DropdownMenuItem>
        {request.status === "pending" && canApprove && <>
          <DropdownMenuItem disabled={isActioning} onSelect={() => onApprove(request)} className="cursor-pointer gap-2 text-xs text-emerald-700 focus:bg-emerald-50 focus:text-emerald-700">
            <i className="ri-checkbox-circle-line text-sm" aria-hidden="true" />{$ui("Approve")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isActioning} onSelect={() => onRequestReject(request)} className="cursor-pointer gap-2 text-xs text-rose-700 focus:bg-rose-50 focus:text-rose-700">
            <i className="ri-close-circle-line text-sm" aria-hidden="true" />{$ui("Reject")}
          </DropdownMenuItem>
        </>}
        {isSuperAdmin && onDelete && <DropdownMenuItem disabled={isActioning} onSelect={() => onDelete(request)} className="cursor-pointer gap-2 border-t border-border text-xs text-rose-600 focus:bg-rose-50 focus:text-rose-600">
          <i className="ri-delete-bin-line text-sm" aria-hidden="true" />{$ui("Delete")}
        </DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
