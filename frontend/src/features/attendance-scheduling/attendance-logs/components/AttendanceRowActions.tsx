import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect, memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime } from "../constants";
import { isPersistedAttendanceRecordId } from "../utils/attendanceRecordUtils";

interface AttendanceRowActionsProps {
  record: AttendanceRecord;
  canManage: boolean;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  onRebuildBiometric?: (employeeId: string, month: string) => void;
}

function isWithin24Hours(dateStr?: string): boolean {
  if (!dateStr) return false;
  const d = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  return diffMs >= -86400000 && diffMs <= 86400000;
}

/** Returns YYYY-MM from an attendance record date */
function recordMonth(dateStr?: string): string {
  if (!dateStr) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  return dateStr.slice(0, 7);
}

export const AttendanceRowActions = memo(function AttendanceRowActions({
  record: r,
  canManage,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  onRebuildBiometric,
}: AttendanceRowActionsProps) {
  const $ui = useAppUiText();
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const emp = r.employees;
  const isDeletableToday = canManage && isPersistedAttendanceRecordId(r.id) && isWithin24Hours(r.date);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    }
    if (actionMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [actionMenuOpen]);

  return (
    <td className="py-3 px-1.5 w-[84px] text-center relative whitespace-nowrap sm:px-3 sm:w-16">
      <div
        className="flex flex-col items-center gap-1 sm:hidden"
        aria-label={$ui("Check In") + " / " + $ui("Check Out")}
      >
        <span
          className="inline-flex items-center gap-1 text-xs leading-tight tabular-nums"
          title={$ui("Check In")}
        >
          <i className="ri-login-box-line text-[11px] text-emerald-600" aria-hidden="true" />
          <span className={r.clock_in ? "font-semibold text-foreground" : "text-muted-foreground"}>
            {r.clock_in ? formatTime(r.clock_in) : "—"}
          </span>
        </span>
        <span
          className="inline-flex items-center gap-1 text-xs leading-tight tabular-nums"
          title={$ui("Check Out")}
        >
          <i className="ri-logout-box-r-line text-[11px] text-rose-500" aria-hidden="true" />
          <span className={r.clock_out ? "font-semibold text-foreground" : "text-muted-foreground"}>
            {r.clock_out ? formatTime(r.clock_out) : "—"}
          </span>
        </span>
      </div>
      <div ref={actionMenuRef} className="hidden text-left sm:inline-block">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActionMenuOpen((p) => !p);
          }}
          className="inline-flex items-center justify-center gap-1 w-8 h-7 bg-white border border-border rounded-lg text-foreground hover:bg-accent shadow-2xs transition-colors cursor-pointer"
          title={$ui("Options")}
        >
          <i className="ri-settings-3-line text-xs text-primary dark:text-sky-400" />
          <i className="ri-arrow-down-s-line text-[10px] text-muted-foreground" />
        </button>

        {actionMenuOpen && (
          <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-border rounded-xl shadow-lg py-1 z-30 text-xs">
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setActionMenuOpen(false);
                  onEditRecord(r);
                }}
                className="w-full px-3 py-1.5 text-left text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-edit-line text-primary dark:text-sky-400" />
                <span>{$ui("Edit Log")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setActionMenuOpen(false);
                onSelectRecord(r);
              }}
              className="w-full px-3 py-1.5 text-left text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
            >
              <i className="ri-file-list-3-line text-primary dark:text-sky-400" />
              <span>{$ui("View Details")}</span>
            </button>

            {canManage && onRebuildBiometric && emp?.id && (
              <>
                <div className="border-t border-border my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setActionMenuOpen(false);
                    onRebuildBiometric(emp.id, recordMonth(r.date));
                  }}
                  className="w-full px-3 py-1.5 text-left text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center gap-2 cursor-pointer"
                  title={$ui("Re-replay biometric raw logs for this month after correcting the employee's enroll ID")}
                >
                  <i className="ri-refresh-line" />
                  <span>{$ui("Rebuild from Biometric (")}{$ui(recordMonth(r.date))})</span>
                </button>
              </>
            )}

            {isDeletableToday && (
              <>
                <div className="border-t border-border my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setActionMenuOpen(false);
                    onDeleteRecord(r.id);
                  }}
                  className="w-full px-3 py-1.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                  title={$ui("Delete today's record to allow employee to check in/out again")}
                >
                  <i className="ri-delete-bin-line" />
                  <span>{$ui("Delete Record")}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </td>
  );
});
