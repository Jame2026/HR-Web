import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";

interface LeaveHeaderProps {
  onLeaveTodayCount: number;
  onRequestLeave: () => void;
  canManage?: boolean;
  onRequestLeaveFor?: () => void;
  onCreateNewLeave?: () => void;
  onOpenLeaveSettings?: () => void;
  onOpenHolidaysModal?: () => void;
  holidayCount?: number;
  canManageSettings?: boolean;
}

export const LeaveHeader = memo(function LeaveHeader({
  onLeaveTodayCount: _onLeaveTodayCount,
  onRequestLeave,
  canManage = true,
  onRequestLeaveFor,
  onCreateNewLeave,
  onOpenLeaveSettings,
  onOpenHolidaysModal: _onOpenHolidaysModal,
  holidayCount: _holidayCount,
  canManageSettings = true,
}: LeaveHeaderProps) {
  const $ui = useAppUiText();

  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-primary">{$ui("Leave Management")}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Leaves & Time Off")}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button">
              <AppIcon className="ri-add-line size-4" />
              {$ui("Leaves")}
              <AppIcon className="ri-arrow-down-s-line size-4 opacity-90" />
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

        {canManageSettings && onOpenLeaveSettings && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={$ui("Leave settings")}>
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-lg">
              <DropdownMenuItem onSelect={() => onOpenLeaveSettings()}>
                <i className="ri-settings-3-line text-muted-foreground text-base" />
                {$ui("Leave Setting")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
});
