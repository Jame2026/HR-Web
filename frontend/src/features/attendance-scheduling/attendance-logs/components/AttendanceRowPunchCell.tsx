import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { OutsideWorkChip } from "./OutsideWorkChip";
import { AutoCheckoutChip } from "./AutoCheckoutChip";
import { attendancePunchReasons } from "../utils/attendancePunchReasons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/components/ui/tooltip";

function PunchTime({ value, reason, className, label }: { value: string; reason: string; className: string; label: string }) {
  if (!reason) return <span className={className}>{value}</span>;
  return <Tooltip>
    <TooltipTrigger asChild>
      <span tabIndex={0} className={`${className} cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}>{value}</span>
    </TooltipTrigger>
    <TooltipContent side="top" className="max-w-xs rounded-lg px-3 py-2">
      <p className="mb-1 font-semibold">{label}</p>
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
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  const reasons = attendancePunchReasons(r.notes);
  const isTimeRequest = Boolean(r.notes?.includes("[Time Request]"));
  const timeRequestChip = "inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300";

  return (
    <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
      <TooltipProvider delayDuration={150}>
      <div className="flex items-center gap-1.5 text-[11px] text-foreground font-sans">
        <PunchTime value={hasClockIn ? formatTime(r.clock_in) : "—"} reason={reasons.clockIn} label={`${$ui("Clock In")} · ${$ui("Remark")}`} className={hasClockIn ? isTimeRequest ? timeRequestChip : "font-semibold text-foreground" : "text-muted-foreground"} />
        <span className="text-muted-foreground text-[10px]">→</span>
        <PunchTime value={hasClockOut ? formatTime(r.clock_out) : "—"} reason={reasons.clockOut} label={`${$ui("Clock Out")} · ${$ui("Remark")}`} className={hasClockOut ? isTimeRequest ? timeRequestChip : "font-semibold text-foreground" : "text-muted-foreground"} />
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
      </TooltipProvider>
    </td>
  );
});
