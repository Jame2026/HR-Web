import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React from "react";
import type { EmployeeMovement } from "../types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface MovementsTableRowMenuProps {
  movement: EmployeeMovement;
  onSelect: (m: EmployeeMovement) => void;
  onEdit?: (m: EmployeeMovement) => void;
  onDelete?: (m: EmployeeMovement) => void;
}

export const MovementsTableRowMenu: React.FC<MovementsTableRowMenuProps> = ({
  movement: m,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const $ui = useAppUiText();
  const employeeName = formatKhmerFullName(m.employees);

  return (
    <td className="py-3.5 px-4 text-center relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={$ui("Actions for {{name}}", { name: employeeName })}
            onClick={(e) => e.stopPropagation()}
            className="h-8 w-12 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50 data-[state=open]:bg-[#2990ea] data-[state=open]:text-white data-[state=open]:border-[#2990ea] data-[state=open]:hover:bg-[#2990ea]"
          >
            <i className="ri-settings-3-fill text-sm" />
            <i className="ri-arrow-down-s-line text-xs" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 bg-white p-0 py-1.5 text-sm text-left">
          <DropdownMenuItem
            onSelect={() => onSelect(m)}
            className="w-full text-left rounded-none px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 gap-2.5 cursor-pointer font-normal leading-snug"
          >
            <i className="ri-eye-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("View this change status")}</span>
          </DropdownMenuItem>

          {onEdit && (
            <DropdownMenuItem
              onSelect={() => onEdit(m)}
              className="w-full text-left rounded-none px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 gap-2.5 cursor-pointer font-normal leading-snug"
            >
              <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
              <span>{$ui("Edit this change status")}</span>
            </DropdownMenuItem>
          )}

          {onDelete && (
            <DropdownMenuItem
              onSelect={() => {
                if (window.confirm(appUiText("Are you sure you want to delete this change status record?"))) {
                  onDelete(m);
                }
              }}
              className="w-full text-left rounded-none px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 gap-2.5 cursor-pointer font-normal leading-snug"
            >
              <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
              <span>{$ui("Delete this Change Status")}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  );
};
