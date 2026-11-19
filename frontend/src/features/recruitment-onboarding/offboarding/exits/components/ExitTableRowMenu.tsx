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
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface ExitTableRowMenuProps {
  exitItem: EmployeeExit;
  canManage?: boolean;
  onView: (exit: EmployeeExit) => void;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

const triggerClassName =
  "h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50 data-[state=open]:bg-[#2990ea] data-[state=open]:text-white data-[state=open]:border-[#2990ea] data-[state=open]:hover:bg-[#2990ea]";
const menuItemClassName =
  "w-full text-left rounded-none px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 gap-2.5 cursor-pointer font-normal leading-snug";
const actionButtonClassName =
  "w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors";
const panelClassName = "w-52 bg-white p-0 py-1.5 text-[13px] text-left";

export const ExitTableRowMenu: React.FC<ExitTableRowMenuProps> = ({
  exitItem: ex,
  canManage = false,
  onView,
  onEdit,
  onDelete,
  onInterview,
  onRecover,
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

  const trigger = (
    <button
      type="button"
      aria-label={$ui("Actions for {{name}}", { name: employeeName })}
      onClick={(e) => e.stopPropagation()}
      className={triggerClassName}
    >
      <i className="ri-settings-3-fill text-xs" />
      <i className="ri-arrow-down-s-line text-[11px]" />
    </button>
  );

  if (ex.is_status_recovery) {
    return (
      <td className="py-2.5 px-3 text-center relative">
        <Popover open={recoveryOpen} onOpenChange={setRecoveryOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={4}
            collisionPadding={8}
            data-motion="none"
            className={panelClassName}
          >
            {canManage && (
              <div className="px-3 py-2">
                <label htmlFor={`exit-status-${ex.employee_id}`} className="mb-1 block text-[11px] font-semibold text-foreground">{$ui("Set employee status")}</label>
                <select id={`exit-status-${ex.employee_id}`} defaultValue={String((ex.employees as any)?.status || "inactive").toLowerCase()} onChange={(event) => { setRecoveryOpen(false); onRecover?.({ ...ex, reason_type: event.target.value }); }} className="w-full border border-input bg-white px-2 py-1.5 text-xs">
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
                    onEdit(ex);
                  }}
                  className={actionButtonClassName}
                >
                  <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
                  <span>{$ui("Edit this exit")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onDelete(ex.id);
                  }}
                  className={actionButtonClassName}
                >
                  <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
                  <span>{$ui("Delete this Exits")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false);
                    onInterview?.(ex);
                  }}
                  className={actionButtonClassName}
                >
                  <i className="ri-chat-1-line text-sm text-muted-foreground shrink-0" />
                  <span>{$ui("Exit Interview")}</span>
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
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent align="end" className={panelClassName}>
          <DropdownMenuItem onSelect={() => onView(ex)} className={menuItemClassName}>
            <i className="ri-eye-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("View this exit")}</span>
          </DropdownMenuItem>

          {canManage && (
            <>
              <DropdownMenuItem onSelect={() => onEdit(ex)} className={menuItemClassName}>
                <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Edit this exit")}</span>
              </DropdownMenuItem>

              <DropdownMenuItem onSelect={() => onDelete(ex.id)} className={menuItemClassName}>
                <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Delete this Exits")}</span>
              </DropdownMenuItem>

              <DropdownMenuItem onSelect={() => onInterview?.(ex)} className={menuItemClassName}>
                <i className="ri-chat-1-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Exit Interview")}</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  );
};
