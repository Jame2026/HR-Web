import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";

interface LeaveHeaderProps {
  /** Filtered request count shown under the title. */
  requestCount: number;
  /** Export menu rendered by the page so it uses the same filtered rows. */
  exportSlot?: ReactNode;
  onRequestLeave: () => void;
  canManage?: boolean;
  onRequestLeaveFor?: () => void;
  onCreateNewLeave?: () => void;
  onOpenLeaveSettings?: () => void;
  onOpenHolidaysModal?: () => void;
  canManageSettings?: boolean;
  /** Kept for callers that still pass the old header stats. */
  onLeaveTodayCount?: number;
  holidayCount?: number;
}

export const LeaveHeader = memo(function LeaveHeader({
  requestCount,
  exportSlot,
  onRequestLeave,
  canManage = true,
  onRequestLeaveFor,
  onCreateNewLeave,
  onOpenLeaveSettings,
  onOpenHolidaysModal,
  canManageSettings = true,
}: LeaveHeaderProps) {
  const $ui = useAppUiText();
  const countLabel = requestCount === 1 ? $ui("{{value0}} request", { value0: requestCount }) : $ui("{{value0}} requests", { value0: requestCount });

  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">{$ui("Leave records")}</h1>
        <p className="mt-1 text-xs tabular-nums text-[#64748B]">{countLabel}</p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {exportSlot}

        {(onOpenLeaveSettings || onOpenHolidaysModal) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={$ui("Leave settings")}
                className="h-11 w-11 rounded-lg"
              >
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-lg">
              {canManageSettings && onOpenLeaveSettings && (
                <DropdownMenuItem onSelect={() => onOpenLeaveSettings()}>
                  <i className="ri-settings-3-line text-muted-foreground text-base" />
                  {$ui("Leave Setting")}
                </DropdownMenuItem>
              )}
              {onOpenHolidaysModal && (
                <DropdownMenuItem onSelect={() => onOpenHolidaysModal()}>
                  <i className="ri-calendar-event-line text-muted-foreground text-base" />
                  {$ui("Holidays")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              className="h-11 w-11 gap-1.5 rounded-lg px-0 sm:h-10 sm:w-auto sm:px-4"
              aria-label={$ui("New request")}
            >
              <AppIcon className="ri-add-line size-4" />
              <span className="hidden sm:inline">{$ui("New request")}</span>
              <AppIcon className="hidden ri-arrow-down-s-line size-4 opacity-90 sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 rounded-lg">
            {onCreateNewLeave && (
              <DropdownMenuItem onSelect={() => onCreateNewLeave()}>
                <i className="ri-add-circle-line text-muted-foreground text-base" />
                {$ui("Create New Leave")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => onRequestLeave()}>
              <i className="ri-file-add-line text-muted-foreground text-base" />
              {$ui("Submit Leave Request")}
            </DropdownMenuItem>
            {canManage && onRequestLeaveFor && (
              <DropdownMenuItem onSelect={() => onRequestLeaveFor()}>
                <i className="ri-user-shared-line text-muted-foreground text-base" />
                {$ui("Submit Leave Request for Member")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
});
