import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { OutsideWorkChip } from "./OutsideWorkChip";
import { AutoCheckoutChip } from "./AutoCheckoutChip";
import { attendancePunchReasons } from "../utils/attendancePunchReasons";

interface AttendanceRowPunchCellProps {
  record: AttendanceRecord;
  hasClockIn: boolean;
  hasClockOut: boolean;
  canManage?: boolean;
  onEditRecord: (record: AttendanceRecord) => void;
}

export const AttendanceRowPunchCell = memo(function AttendanceRowPunchCell({
  record: r,
  hasClockIn,
  hasClockOut,
  canManage = false,
  onEditRecord,
}: AttendanceRowPunchCellProps) {
  const $ui = useAppUiText();
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  const reasons = attendancePunchReasons(r.notes);

  return (
    <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
      <div className="flex items-center gap-1.5 text-[11px] text-foreground font-sans">
        <span title={reasons.clockIn || undefined} tabIndex={reasons.clockIn ? 0 : undefined} className={hasClockIn ? "font-semibold text-foreground" : "text-muted-foreground"}>
          {hasClockIn ? formatTime(r.clock_in) : "—"}
        </span>
        <span className="text-muted-foreground text-[10px]">→</span>
        <span title={reasons.clockOut || undefined} tabIndex={reasons.clockOut ? 0 : undefined} className={hasClockOut ? "font-semibold text-foreground" : "text-muted-foreground"}>
          {hasClockOut ? formatTime(r.clock_out) : "—"}
        </span>
        <OutsideCheckoutChip record={r} />
        <OutsideWorkChip record={r} />
        {hasClockIn && hasClockOut && (
          <span className="text-[10px] font-semibold text-muted-foreground">
            ({netHours})
          </span>
        )}
        <AutoCheckoutChip record={r} />

        {canManage && (
          <button
            type="button"
            onClick={() => onEditRecord(r)}
            className="p-0.5 text-muted-foreground hover:text-primary dark:hover:text-sky-400 cursor-pointer rounded hover:bg-accent transition-colors ml-0.5"
            title={$ui("Edit Punch")}
          >
            <i className="ri-edit-line text-[11px]" />
          </button>
        )}
      </div>
    </td>
  );
});
