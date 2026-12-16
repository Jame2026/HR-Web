import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionTypeOption } from "../../types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

interface MissionTypeActionMenuProps {
  typeItem: MissionTypeOption;
  onEdit: (t: MissionTypeOption) => void;
  onToggleStatus: (t: MissionTypeOption) => void;
  onDelete: (id: string) => void;
}

export const MissionTypeActionMenu: React.FC<MissionTypeActionMenuProps> = ({
  typeItem,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const $ui = useAppUiText();
  const isCurrentActive = (typeItem.status || "").toLowerCase() === "active";
  const itemClass = "cursor-pointer gap-2.5 text-sm";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={$ui("Actions")}
          aria-label={$ui("Actions")}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11"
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
        sideOffset={6}
        className="z-[60] min-w-56 rounded-lg bg-card shadow-lg"
      >
        <DropdownMenuItem onSelect={() => onEdit(typeItem)} className={itemClass}>
          <i className="ri-edit-line text-base" aria-hidden="true" />
          {$ui("Edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onToggleStatus(typeItem)} className={itemClass}>
          <i
            className={`${isCurrentActive ? "ri-forbid-line" : "ri-checkbox-circle-line"} text-base`}
            aria-hidden="true"
          />
          {isCurrentActive ? $ui("Disable") : $ui("Enable")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onDelete(typeItem.id)} className={itemClass}>
          <i className="ri-delete-bin-line text-base" aria-hidden="true" />
          {$ui("Delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
