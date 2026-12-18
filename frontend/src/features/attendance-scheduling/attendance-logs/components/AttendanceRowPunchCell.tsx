import { columnStyle } from "./recordAppearance";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { OutsideWorkChip } from "./OutsideWorkChip";
import { AutoCheckoutChip } from "./AutoCheckoutChip";
import { attendancePunchReasons, attendanceRequestedPunches } from "../utils/attendancePunchReasons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/components/ui/tooltip";

import { attendanceRowCursor } from "../utils/attendanceCursor";

function PunchTime({ value, reason, className }: Readonly<{ value: string; reason: string; className: string }>) {
  const { columns } = useStatusPreferences();
  const style = columnStyle(columns?.["Clock In-Out"]);
  if (!reason) return <span style={style} className={className}>{value}</span>;
  return <Tooltip>
    <TooltipTrigger asChild>
      <button type="button" style={{ ...style, cursor: attendanceRowCursor }} className={`${className} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}>{value}</button>
    </TooltipTrigger>
    <TooltipContent side="top" className="max-w-xs border-0 bg-foreground px-2 py-1 text-background shadow-none">
      <p className="break-words whitespace-pre-wrap leading-5">{reason}</p>
    </TooltipContent>
  </Tooltip>;
}

interface AttendanceRowPunchCellProps {
  record: AttendanceRecord;
  hasClockIn: boolean;
  hasClockOut: boolean;
  canManage?: boolean;
  isNonWorkingDay?: boolean;
  onEditRecord: (record: AttendanceRecord) => void;
}

export const AttendanceRowPunchCell = memo(function AttendanceRowPunchCell({
  record: r,
  hasClockIn,
  hasClockOut,
  canManage = false,
  isNonWorkingDay = false,
  onEditRecord,
}: AttendanceRowPunchCellProps) {
  const $ui = useAppUiText();
  const missingPunchText = isNonWorkingDay ? $ui("N/A") : "—";
  const missingPunchClass = isNonWorkingDay ? "text-foreground" : "text-muted-foreground";
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in).replace(/m$/, "min");
  const reasons = attendancePunchReasons(r.notes);
  const requestedPunches = attendanceRequestedPunches(r.notes);
  function punchClass(present: boolean, corrected: boolean) {
    if (!present) return missingPunchClass;
    return corrected ? "font-semibold text-emerald-700 dark:text-emerald-300" : "font-semibold text-foreground";
  }

  return (
    <td className="hidden py-2.5 pl-2 pr-0 whitespace-nowrap sm:table-cell">
      <TooltipProvider delayDuration={150}>
      <div className="flex flex-col gap-1 text-[11px] text-foreground font-sans">
      <div className="flex items-center gap-1.5">
        <PunchTime value={hasClockIn ? formatTime(r.clock_in) : missingPunchText} reason={reasons.clockIn} className={punchClass(hasClockIn, requestedPunches.clockIn)} />
        <span className="text-muted-foreground text-[10px]">→</span>
        <PunchTime value={hasClockOut ? formatTime(r.clock_out) : missingPunchText} reason={reasons.clockOut} className={punchClass(hasClockOut, requestedPunches.clockOut)} />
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
      <div className="flex flex-wrap items-center gap-1 empty:hidden">
        <OutsideCheckoutChip record={r} />
        <OutsideWorkChip record={r} />
        <AutoCheckoutChip record={r} />
      </div>
        {hasClockIn && hasClockOut && (
          <span className="text-[10px] font-semibold text-muted-foreground">
            ({netHours})
          </span>
        )}
      </div>
      </TooltipProvider>
    </td>
  );
});
