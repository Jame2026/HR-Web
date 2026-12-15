import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

interface LeaveRowActionsDropdownProps {
  request: LeaveRequest;
  canAct: boolean;
  actionLabel: string;
  canCancel: boolean;
  canDelete?: boolean;
  /** 40px in the table, 44px on touch cards. */
  buttonClassName?: string;
  onInspect: (req: LeaveRequest) => void;
  onApprove: (req: LeaveRequest) => void;
  onReject: (req: LeaveRequest) => void;
  onCancel: (req: LeaveRequest) => void;
  onDelete?: (req: LeaveRequest) => void;
}

export const LeaveRowActionsDropdown = memo(function LeaveRowActionsDropdown({
  request,
  canAct,
  actionLabel,
  canCancel,
  canDelete = false,
  buttonClassName,
  onInspect,
  onApprove,
  onReject,
  onCancel,
  onDelete,
}: LeaveRowActionsDropdownProps) {
  const $ui = useAppUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  // The employee voids their own pending leave; whoever can decide it may void it too, as with time requests.
  const canVoid = canCancel || (request.status === "pending" && canAct);
  const approveText = actionLabel === "Endorse"
    ? $ui("Endorse this leave request")
    : $ui("Approve this leave request");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={$ui("Actions")}
          aria-label={$ui("Actions")}
          className={cn(
            "inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11",
            buttonClassName,
          )}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="z-[60] min-w-56 rounded-lg bg-card shadow-lg"
      >
        <DropdownMenuItem onSelect={() => onInspect(request)} className={itemClass}>
          <i className="ri-eye-line text-base" aria-hidden="true" />
          {$ui("View this leave request")}
        </DropdownMenuItem>

        {canVoid && (
          <DropdownMenuItem onSelect={() => onCancel(request)} className={itemClass}>
            <i className="ri-file-forbid-line text-base" aria-hidden="true" />
            {$ui("Void this leave request")}
          </DropdownMenuItem>
        )}

        {canAct && (
          <>
            <DropdownMenuItem onSelect={() => onApprove(request)} className={itemClass}>
              <i className="ri-checkbox-circle-line text-base" aria-hidden="true" />
              {approveText}
            </DropdownMenuItem>

            <DropdownMenuItem onSelect={() => onReject(request)} className={itemClass}>
              <i className="ri-close-circle-line text-base" aria-hidden="true" />
              {$ui("Reject this leave request")}
            </DropdownMenuItem>
          </>
        )}

        {canDelete && onDelete && (
          <DropdownMenuItem onSelect={() => onDelete(request)} className={itemClass}>
            <i className="ri-delete-bin-line text-base" aria-hidden="true" />
            {$ui("Delete this leave request")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
