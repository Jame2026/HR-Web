import { StatusStyleMenuItem } from "../StatusStyleProvider";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import mailDown from "@fluentui/svg-icons/icons/mail_arrow_down_20_regular.svg?url";
import mailUp from "@fluentui/svg-icons/icons/mail_arrow_up_20_regular.svg?url";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

function RequestIcon({ src }: Readonly<{ src: string }>) {
  const mask = `url("${src}") center / contain no-repeat`;
  return <span aria-hidden="true" className="size-4 shrink-0 bg-current" style={{ mask, WebkitMask: mask }} />;
}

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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>{ui("Overtimes")}<AppIcon className="ri-arrow-down-s-line size-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-[calc(100vw-1rem)] p-1 text-muted-foreground">
        {canManage && <>
          <DropdownMenuItem className="gap-2 px-3 py-2" onSelect={onCreateNew}>
            <AppIcon className="ri-add-circle-line size-4" />{ui("Create new overtime")}
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 px-3 py-2" disabled={!canRequestSelf} onSelect={onCreateRequest}>
            <RequestIcon src={mailDown} />{ui("Create Overtime Request")}
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 px-3 py-2" onSelect={onCreateRequestFor}>
            <RequestIcon src={mailUp} />{ui("Create Overtime Request For")}
          </DropdownMenuItem>
        </>}
        {canManage && canManageSettings && <DropdownMenuSeparator />}
        {canManageSettings && (
          <DropdownMenuItem className="gap-2 px-3 py-2" onSelect={onOpenSettings}>
            <AppIcon className="ri-settings-3-line size-4" />{ui("Overtime Setting")}
          </DropdownMenuItem>
        )}
        <StatusStyleMenuItem />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
