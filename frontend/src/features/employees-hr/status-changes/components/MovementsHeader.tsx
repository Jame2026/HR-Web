import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import type { EmployeeMovement } from "../types";

interface MovementsHeaderProps {
  movements: EmployeeMovement[];
  onOpenRecordModal: () => void;
  onOpenSettings?: () => void;
  canManageSettings?: boolean;
}

export const MovementsHeader: React.FC<MovementsHeaderProps> = ({
  onOpenRecordModal,
  onOpenSettings,
  canManageSettings = true,
}) => {
  const $ui = useAppUiText();

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Change Status")}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          size="lg"
          onClick={onOpenRecordModal}
          className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
        >
          {$ui("Change Status")}
        </Button>
        {canManageSettings && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={$ui("More Change Status actions")}>
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-lg">
              <DropdownMenuItem asChild>
                <Link to="/change-statuses/settings" onClick={onOpenSettings}>
                  <AppIcon className="ri-settings-3-line size-4" />
                  {$ui("Change Status Setting")}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
};
