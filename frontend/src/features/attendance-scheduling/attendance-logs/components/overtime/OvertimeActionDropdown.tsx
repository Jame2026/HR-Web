import { RequestActions } from "../RequestActions";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";

export interface OvertimeActionDropdownProps {
  onCreateNew: () => void;
  onCreateRequest: () => void;
  onCreateRequestFor: () => void;
  onOpenSettings: () => void;
  canManage?: boolean;
  canRequestSelf?: boolean;
  canManageSettings?: boolean;
}

export function OvertimeActionDropdown({
  onCreateNew, onCreateRequest, onCreateRequestFor, onOpenSettings,
  canManage = true, canRequestSelf = true, canManageSettings = true,
}: Readonly<OvertimeActionDropdownProps>) {
  const ui = useUiText();
  if (!canManage && !canManageSettings) return null;
  return (
    <RequestActions
      settings={canManageSettings && (
        <DropdownMenuItem onSelect={onOpenSettings}>
          <AppIcon className="ri-settings-3-line size-4 text-muted-foreground" />{ui("Overtime Setting")}
        </DropdownMenuItem>
      )}
    >
      {canManage && (
        <>
          <DropdownMenuItem onSelect={onCreateNew}>
            <AppIcon className="ri-add-circle-line size-4 text-muted-foreground" />{ui("Create new overtime")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!canRequestSelf} onSelect={onCreateRequest}>
            <AppIcon className="ri-file-add-line size-4 text-muted-foreground" />{ui("Create Overtime Request")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onCreateRequestFor}>
            <AppIcon className="ri-user-shared-line size-4 text-muted-foreground" />{ui("Create Overtime Request For")}
          </DropdownMenuItem>
        </>
      )}
    </RequestActions>
  );
}
