import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";

interface DisciplinaryHeaderProps {
  onOpenCreateModal: () => void;
  canManage?: boolean;
  canManageSettings?: boolean;
  canViewEmployees?: boolean;
  canViewChangeStatus?: boolean;
  canViewExits?: boolean;
  canViewWarnings?: boolean;
  canViewComplaints?: boolean;
}

export const DisciplinaryHeader = memo(function DisciplinaryHeader({
  onOpenCreateModal,
  canManage = false,
  canManageSettings = false,
}: DisciplinaryHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Warnings")}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {canManage && (
          <Button type="button" onClick={onOpenCreateModal}>
            <AppIcon className="ri-add-line size-4" />
            {$ui("Warnings")}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={$ui("More Warning actions")}>
              <AppIcon className="ri-more-line" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-lg">
            {canManageSettings && (
              <DropdownMenuItem asChild>
                <Link to="/warnings/settings">
                  <AppIcon className="ri-settings-3-line size-4" />
                  {$ui("Warning Setting")}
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
