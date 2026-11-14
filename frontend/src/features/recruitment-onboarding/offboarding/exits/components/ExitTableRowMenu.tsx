import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { EmployeeExit } from "../types";
import type { ExitStatusTypeSetting } from "../settings/types";

interface ExitTableRowMenuProps {
  exitItem: EmployeeExit;
  isOpen: boolean;
  actionRef: React.RefObject<HTMLTableCellElement | null>;
  canManage?: boolean;
  onToggle: (id: string) => void;
  onView: (exit: EmployeeExit) => void;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

export const ExitTableRowMenu: React.FC<ExitTableRowMenuProps> = ({
  exitItem: ex,
  isOpen,
  actionRef,
  canManage = false,
  onToggle,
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
  return (
    <td className="py-2.5 px-3 text-center relative" ref={isOpen ? actionRef : null}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(ex.id);
        }}
        className={`h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs ${
          isOpen
            ? "bg-[#2990ea] text-white border border-[#2990ea]"
            : "bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50"
        }`}
      >
        <i className="ri-settings-3-fill text-xs" />
        <i className="ri-arrow-down-s-line text-[11px]" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-2 top-[34px] w-52 bg-white border border-border rounded-sm shadow-md py-1.5 z-50 text-[13px] animate-in fade-in zoom-in-95 duration-100 text-left"
        >
          {ex.is_status_recovery ? (
            canManage && <div className="px-3 py-2">
              <label htmlFor={`exit-status-${ex.employee_id}`} className="mb-1 block text-[11px] font-semibold text-foreground">{$ui("Set employee status")}</label>
              <select id={`exit-status-${ex.employee_id}`} defaultValue={String((ex.employees as any)?.status || "inactive").toLowerCase()} onChange={(event) => { onToggle(""); onRecover?.({ ...ex, reason_type: event.target.value }); }} className="w-full border border-input bg-white px-2 py-1.5 text-xs">
                {statusTypes.filter(({ name, status }) => status === "active" || name.trim().toLowerCase() === "exited").map(({ name }) => <option key={name} value={name.toLowerCase().replace(/[\s-]+/g, "_")}>{name}</option>)}
                <option value="active">{$ui("Restore to Active")}</option>
              </select>
            </div>
          ) : <button
            type="button"
            onClick={() => {
              onToggle("");
              onView(ex);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-eye-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("View this exit")}</span>
          </button>}

          {canManage && (
            <>
              <button
                type="button"
                onClick={() => {
                  onToggle("");
                  onEdit(ex);
                }}
                className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
              >
                <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Edit this exit")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggle("");
                  onDelete(ex.id);
                }}
                className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
              >
                <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Delete this Exits")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggle("");
                  onInterview?.(ex);
                }}
                className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
              >
                <i className="ri-chat-1-line text-sm text-muted-foreground shrink-0" />
                <span>{$ui("Exit Interview")}</span>
              </button>
            </>
          )}
        </div>
      )}
    </td>
  );
};

