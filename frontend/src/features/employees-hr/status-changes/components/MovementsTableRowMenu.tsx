import { confirmAction } from '@/shared/components/ui/confirmation';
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
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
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
  // The Join record is the employee's starting point; it can be corrected but never deleted.
  const isJoin = m.title?.trim().toLowerCase() === "join";

  return (
    <td className="py-3.5 px-4 text-center relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={$ui("Actions for {{name}}", { name: employeeName })}
            onClick={(e) => e.stopPropagation()}
            className="text-muted-foreground hover:text-foreground hover:bg-muted/60 data-[state=open]:bg-accent data-[state=open]:text-foreground"
          >
            <AppIcon className="ri-settings-3-line size-4" />
          </Button>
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

          {onDelete && !isJoin && (
            <DropdownMenuItem
              onSelect={async () => {
                if (await confirmAction({
                  title: $ui("Delete this record?"),
                  message: appUiText("Are you sure you want to delete this change status record?"),
                  confirmLabel: $ui("Delete"),
                  tone: 'danger',
                  placement: 'right',
                })) {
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
