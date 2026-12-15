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
  const itemClass = "cursor-pointer gap-2.5 text-sm";

  return (
    <td className="py-3.5 px-4 text-center relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" title={$ui("Actions")} aria-label={$ui("Actions for {{name}}", { name: employeeName })}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="z-[60] min-w-56 rounded-lg bg-card shadow-lg">
          <DropdownMenuItem onSelect={() => onSelect(m)} className={itemClass}>
            <i className="ri-eye-line text-base" aria-hidden="true" /><span>{$ui("View this change status")}</span>
          </DropdownMenuItem>

          {onEdit && (
            <DropdownMenuItem onSelect={() => onEdit(m)} className={itemClass}>
              <i className="ri-edit-box-line text-base" aria-hidden="true" /><span>{$ui("Edit this change status")}</span>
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
              className="cursor-pointer gap-2.5 text-sm text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <i className="ri-delete-bin-line text-base" aria-hidden="true" /><span>{$ui("Delete this Change Status")}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  );
};
