import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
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
}

function isWithin24Hours(dateStr?: string): boolean {
  if (!dateStr) return false;
  const d = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  return diffMs >= -86400000 && diffMs <= 86400000;
}

export const AttendanceRowActions = memo(function AttendanceRowActions({
  record: r,
  canManage,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
}: AttendanceRowActionsProps) {
  const $ui = useAppUiText();
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  const isDeletableToday = canManage && isPersistedAttendanceRecordId(r.id) && isWithin24Hours(r.date);

  return (
    <td className="py-3 px-1.5 w-[84px] text-center relative whitespace-nowrap sm:w-[4%] sm:px-1 sm:text-center">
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
      <div className="hidden text-center sm:inline-block">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title={$ui("Actions")}
              aria-label={$ui("Actions")}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex size-8 xl:size-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent"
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
            className="z-[60] min-w-56 rounded-lg bg-card shadow-lg"
          >
            <DropdownMenuItem onSelect={() => onSelectRecord(r)} className={itemClass}>
              <i className="ri-eye-line text-base" aria-hidden="true" />
              {$ui("View this attendance log")}
            </DropdownMenuItem>

            {canManage && (
              <DropdownMenuItem onSelect={() => onEditRecord(r)} className={itemClass}>
                <i className="ri-edit-line text-base" aria-hidden="true" />
                {$ui("Edit this attendance log")}
              </DropdownMenuItem>
            )}

            {isDeletableToday && (
              <DropdownMenuItem
                onSelect={() => onDeleteRecord(r.id)}
                className={itemClass}
                title={$ui("Delete today's record to allow employee to check in/out again")}
              >
                <i className="ri-delete-bin-line text-base" aria-hidden="true" />
                {$ui("Delete this attendance log")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </td>
  );
});
