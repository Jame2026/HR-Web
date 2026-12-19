import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";

interface MissionsHeaderProps {
  title?: string;
  onCreateNewMission: () => void;
  /** Super admins only: "Create New Mission" saves the mission already approved. */
  canCreateNewMission?: boolean;
  onCreateMissionRequest: () => void;
  onCreateMissionRequestFor: () => void;
  hideMissionMenu?: boolean;
  onOpenSettings?: () => void;
  canManageSettings?: boolean;
  onCreateForEmployee?: () => void;
  onCreateSelf?: () => void;
  onGoToSettings?: () => void;
  showCreateForEmployee?: boolean;
}

export const MissionsHeader: React.FC<MissionsHeaderProps> = ({
  title = "Missions",
  onCreateNewMission,
  canCreateNewMission = false,
  onCreateMissionRequest,
  onCreateMissionRequestFor,
  showCreateForEmployee = false,
  hideMissionMenu = false,
  onOpenSettings,
  canManageSettings = false,
  onCreateForEmployee,
  onCreateSelf,
  onGoToSettings,
}) => {
  const $ui = useAppUiText();
  onCreateMissionRequestFor = onCreateForEmployee ?? onCreateMissionRequestFor;
  onCreateMissionRequest = onCreateSelf ?? onCreateMissionRequest;
  onOpenSettings = onGoToSettings ?? onOpenSettings;

  return (
    <header className="flex flex-col gap-5 pb-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
      </div>

      {/* Top Right Actions */}
      <div className="flex shrink-0 items-center gap-2">
        {!hideMissionMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button">
                <AppIcon className="ri-add-line size-4" />
                {$ui("Missions")}
                <AppIcon className="ri-arrow-down-s-line size-4 opacity-90" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 rounded-lg">
              {canCreateNewMission && (
                <DropdownMenuItem onSelect={() => onCreateNewMission()}>
                  <i className="ri-add-circle-line text-muted-foreground text-base" />
                  {$ui("Create New Mission")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => onCreateMissionRequest()}>
                <i className="ri-file-add-line text-muted-foreground text-base" />
                {$ui("Create Mission Request")}
              </DropdownMenuItem>
              {showCreateForEmployee && (
                <DropdownMenuItem onSelect={() => onCreateMissionRequestFor()}>
                  <i className="ri-user-shared-line text-muted-foreground text-base" />
                  {$ui("Create Mission Request For")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={$ui("Mission settings")}
            >
              <AppIcon className="ri-more-line" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-lg">
            {canManageSettings && onOpenSettings && (
              <DropdownMenuItem onSelect={onOpenSettings}>
                <i className="ri-settings-3-line text-muted-foreground text-base" />
                {$ui("Setting")}
              </DropdownMenuItem>
            )}
            <StatusStyleMenuItem />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
