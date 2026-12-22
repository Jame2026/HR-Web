import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import type { EmployeeExit } from "../types";

interface ExitHeaderProps {
  onRecord: () => void;
  exits?: EmployeeExit[];
  canViewEmployees?: boolean;
  canViewChangeStatus?: boolean;
  canViewWarnings?: boolean;
  canViewComplaints?: boolean;
  canManage?: boolean;
  canManageSettings?: boolean;
  canCreateExit?: boolean;
  onOpenSettings?: () => void;
}

export const ExitHeader = memo(function ExitHeader({
  onRecord,
  canManage = false,
  canManageSettings = false,
  canCreateExit = false,
  onOpenSettings,
}: ExitHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Exits")}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {(canManage || canCreateExit) && (
          <Button type="button" onClick={onRecord}>
            <AppIcon className="ri-add-line size-4" />
            {$ui("Exits")}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={$ui("More Exit actions")}>
              <AppIcon className="ri-more-line" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-lg">
            {canManageSettings && (
              <DropdownMenuItem asChild>
                <Link to="/exit/settings" onClick={onOpenSettings}>
                  <AppIcon className="ri-settings-3-line size-4" />
                  {$ui("Exit Setting")}
                </Link>
              </DropdownMenuItem>
            )}
            <StatusStyleMenuItem />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
});
