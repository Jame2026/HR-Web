import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { EmployeeExit } from "../types";
import type { ExitStatusTypeSetting } from "../settings/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface ExitTableRowMenuProps {
  exitItem: EmployeeExit;
  canManage?: boolean;
  onView: (exit: EmployeeExit) => void;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  onMoveBack?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

const itemClass = "cursor-pointer gap-2.5 text-sm";
const deleteItemClass = "cursor-pointer gap-2.5 text-sm text-destructive focus:text-destructive focus:bg-destructive/10";
const panelClassName = "z-[60] min-w-56 rounded-lg bg-card shadow-lg";
const popoverPanelClassName =
  "z-[60] w-auto min-w-56 rounded-lg border border-border bg-card p-1 font-sans text-popover-foreground shadow-lg";
const recoveryButtonClassName =
  "relative flex w-full cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground";
const recoveryDeleteClassName =
  "relative flex w-full cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-sm text-destructive outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive";

export const ExitTableRowMenu: React.FC<ExitTableRowMenuProps> = ({
  exitItem: ex,
  canManage = false,
  onView,
  onEdit,
  onDelete,
  onInterview,
  onRecover,
  onMoveBack,
  statusTypes = [
    { name: "Suspended", status: "active", color: "#f59e0b" },
    { name: "Deactivated", status: "active", color: "#64748b" },
    { name: "Exited", status: "active", color: "#ef4444" },
    { name: "Blacklisted", status: "active", color: "#7f1d1d" },
  ],
}) => {
  const $ui = useAppUiText();
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const employeeName = formatKhmerFullName(ex.employees);

  const threeDotTrigger = (
    <button
      type="button"
      aria-label={$ui("Actions for {{name}}", { name: employeeName })}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="5" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="12" cy="19" r="2" />
      </svg>
    </button>
  );

  if (ex.is_status_recovery) {
    return (
      <td className="py-2.5 px-3 text-center relative">
        <Popover open={recoveryOpen} onOpenChange={setRecoveryOpen}>
          <PopoverTrigger asChild>{threeDotTrigger}</PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={6}
            collisionPadding={8}
            data-motion="none"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onClick={(event) => event.stopPropagation()}
            className={popoverPanelClassName}
          >
            {canManage && (
              <div className="mb-1 border-b border-border px-2.5 pb-2.5 pt-1.5">
                <label htmlFor={`exit-status-${ex.employee_id}`} className="mb-1.5 block text-xs font-medium text-muted-foreground">{$ui("Set employee status")}</label>
                <select id={`exit-status-${ex.employee_id}`} defaultValue={String((ex.employees as any)?.status || "inactive").toLowerCase()} onChange={(event) => { setRecoveryOpen(false); onRecover?.({ ...ex, reason_type: event.target.value }); }} className={`${filterSelectClassName} w-full`}>
                  {statusTypes.filter(({ name, status }) => status === "active" || name.trim().toLowerCase() === "exited").map(({ name }) => <option key={name} value={name.toLowerCase().replace(/[\s-]+/g, "_")}>{name}</option>)}
                  <option value="active">{$ui("Restore to Active")}</option>
                </select>
              </div>
            )}

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onMoveBack?.(ex);
                  }}
                  className={recoveryButtonClassName}
                >
                  <i className="ri-user-received-line text-base shrink-0" aria-hidden="true" />
                  <span>{$ui("Move back to Employee")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onEdit(ex);
                  }}
                  className={recoveryButtonClassName}
                >
                  <i className="ri-edit-line text-base shrink-0" aria-hidden="true" />
                  <span>{$ui("Edit this exit")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onInterview?.(ex);
                  }}
                  className={recoveryButtonClassName}
                >
                  <i className="ri-chat-1-line text-base shrink-0" aria-hidden="true" />
                  <span>{$ui("Exit Interview")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onDelete(ex.id);
                  }}
                  className={recoveryDeleteClassName}
                >
                  <i className="ri-delete-bin-6-line text-base shrink-0" aria-hidden="true" />
                  <span>{$ui("Delete this Exits")}</span>
                </button>
              </>
            )}
          </PopoverContent>
        </Popover>
      </td>
    );
  }

  return (
    <td className="py-2.5 px-3 text-center relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{threeDotTrigger}</DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className={panelClassName}>
          <DropdownMenuItem onSelect={() => onView(ex)} className={itemClass}>
            <i className="ri-eye-line text-base" aria-hidden="true" /><span>{$ui("View this exit")}</span>
          </DropdownMenuItem>

          {canManage && (
            <>
              <DropdownMenuItem onSelect={() => onEdit(ex)} className={itemClass}>
                <i className="ri-edit-line text-base" aria-hidden="true" /><span>{$ui("Edit this exit")}</span>
              </DropdownMenuItem>

              {ex.employee_id && (
                <DropdownMenuItem onSelect={() => onMoveBack?.(ex)} className={itemClass}>
                  <i className="ri-user-received-line text-base" aria-hidden="true" /><span>{$ui("Move back to Employee")}</span>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem onSelect={() => onInterview?.(ex)} className={itemClass}>
                <i className="ri-chat-1-line text-base" aria-hidden="true" /><span>{$ui("Exit Interview")}</span>
              </DropdownMenuItem>

              <DropdownMenuItem onSelect={() => onDelete(ex.id)} className={deleteItemClass}>
                <i className="ri-delete-bin-6-line text-base" aria-hidden="true" /><span>{$ui("Delete this Exits")}</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  );
};
