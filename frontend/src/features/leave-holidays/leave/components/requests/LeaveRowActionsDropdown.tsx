import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  onInspect,
  onApprove,
  onReject,
  onCancel,
  onDelete,
}: LeaveRowActionsDropdownProps) {
  const $ui = useAppUiText();

  return (
    <div className="relative inline-block text-left">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="group inline-flex items-center gap-1 px-2 py-1 border border-sky-300 bg-white hover:bg-sky-50 text-sky-600 rounded-md text-xs font-medium shadow-2xs transition-colors cursor-pointer"
            title={$ui("Actions")}
          >
            <i className="ri-settings-3-line text-sm" />
            <i className="ri-arrow-down-s-fill text-[10px] transition-transform group-data-[state=open]:rotate-180" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-44 rounded-xl bg-white shadow-[0_12px_32px_rgba(0,0,0,0.14)] p-0 py-1.5 z-[60]"
        >
          <DropdownMenuItem
            onSelect={() => onInspect(request)}
            className="w-full text-left rounded-none px-3 py-1.5 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer font-medium"
          >
            <i className="ri-eye-line text-sky-600 text-sm" />
            <span>{$ui("View Details")}</span>
          </DropdownMenuItem>

          {canAct && (
            <>
              <DropdownMenuItem
                onSelect={() => onApprove(request)}
                className="w-full text-left rounded-none px-3 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50 focus:bg-emerald-50 focus:text-emerald-700 flex items-center gap-2 cursor-pointer font-semibold"
              >
                <i className="ri-checkbox-circle-line text-emerald-600 text-sm" />
                <span>{actionLabel || $ui("Approve")}</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => onReject(request)}
                className="w-full text-left rounded-none px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50 focus:bg-rose-50 focus:text-rose-700 flex items-center gap-2 cursor-pointer font-semibold"
              >
                <i className="ri-close-circle-line text-rose-600 text-sm" />
                <span>{$ui("Reject")}</span>
              </DropdownMenuItem>
            </>
          )}

          {canCancel && (
            <DropdownMenuItem
              onSelect={() => onCancel(request)}
              className="w-full text-left rounded-none px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 focus:bg-amber-50 focus:text-amber-700 flex items-center gap-2 cursor-pointer font-medium border-t border-border"
            >
              <i className="ri-indeterminate-circle-line text-amber-600 text-sm" />
              <span>{$ui("Cancel Request")}</span>
            </DropdownMenuItem>
          )}

          {canDelete && onDelete && (
            <DropdownMenuItem
              onSelect={() => onDelete(request)}
              className="w-full text-left rounded-none px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 focus:bg-rose-50 focus:text-rose-600 flex items-center gap-2 cursor-pointer font-medium border-t border-border"
            >
              <i className="ri-delete-bin-line text-rose-500 text-sm" />
              <span>{$ui("Delete Request")}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
});
