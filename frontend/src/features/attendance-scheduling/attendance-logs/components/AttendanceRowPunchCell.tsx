import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { OutsideWorkChip } from "./OutsideWorkChip";
import { AutoCheckoutChip } from "./AutoCheckoutChip";
import { attendancePunchReasons, attendanceRequestedPunches } from "../utils/attendancePunchReasons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/components/ui/tooltip";

const remarkCursor = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="18" viewBox="0 0 24 27"><path d="M8 13V3a2 2 0 0 1 4 0v7a2 2 0 0 1 4 0v1a2 2 0 0 1 4 1v1a2 2 0 0 1 3 2v4c0 3-2 5-3 7H10c-1-3-3-5-5-7l-3-4a2 2 0 0 1 3-3l3 3" fill="white" stroke="#333" stroke-width="1.5" stroke-linejoin="round"/></svg>')}") 5 1, pointer`;

function PunchTime({ value, reason, className }: { value: string; reason: string; className: string }) {
  if (!reason) return <span className={className}>{value}</span>;
  return <Tooltip>
    <TooltipTrigger asChild>
      <span tabIndex={0} style={{ cursor: remarkCursor }} className={`${className} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}>{value}</span>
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
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in).replace(/m$/, "min");
  const reasons = attendancePunchReasons(r.notes);
  const requestedPunches = attendanceRequestedPunches(r.notes);
  const correctedTimeClass = "font-semibold text-emerald-700 dark:text-emerald-300";

  return (
    <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
      <TooltipProvider delayDuration={150}>
      <div className="flex flex-col gap-1 text-[11px] text-foreground font-sans">
      <div className="flex items-center gap-1.5">
        <PunchTime value={hasClockIn ? formatTime(r.clock_in) : "—"} reason={reasons.clockIn} className={hasClockIn ? requestedPunches.clockIn ? correctedTimeClass : "font-semibold text-foreground" : "text-muted-foreground"} />
        <span className="text-muted-foreground text-[10px]">→</span>
        <PunchTime value={hasClockOut ? formatTime(r.clock_out) : "—"} reason={reasons.clockOut} className={hasClockOut ? requestedPunches.clockOut ? correctedTimeClass : "font-semibold text-foreground" : "text-muted-foreground"} />
        <OutsideCheckoutChip record={r} />
        <OutsideWorkChip record={r} />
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
