import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../../types";
import { fmtHM, fmtRecordHours } from "../../selfServiceUtils";

interface Props {
  shiftProgress: number | null;
  todayRecord: AttendanceRecord | null;
  elapsedHours: number;
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  workStartTime: string;
  workEndTime: string | null;
  shiftTitle?: string;
  shiftCode?: string;
}

export const LiveClockShiftSnapshot = memo(function LiveClockShiftSnapshot({
  shiftProgress,
  todayRecord,
  elapsedHours,
  isCheckedIn,
  isCheckedOut,
  workStartTime,
  workEndTime,
  shiftCode,
}: Props) {
  const $ui = useAppUiText();
  const clockInDisplay = todayRecord?.clock_in ? todayRecord.clock_in.slice(0, 5) : "—";
  const clockOutDisplay = todayRecord?.clock_out ? todayRecord.clock_out.slice(0, 5) : "—";
  const loggedDisplay = isCheckedOut && (todayRecord?.clock_in || todayRecord?.hours_worked)
    ? fmtRecordHours(todayRecord?.clock_in, todayRecord?.clock_out, todayRecord?.hours_worked)
    : isCheckedIn && elapsedHours > 0
    ? fmtHM(elapsedHours)
    : "—";

  return (
    <div className="flex-1 min-w-0 py-1 lg:px-4">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-muted-foreground font-bold uppercase tracking-wider text-[10.5px]">{$ui("Today's Shift Schedule")}</span>
        <span className="text-foreground text-xs font-mono font-bold flex items-center gap-1.5">
          {shiftCode && (
            <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200 dark:border-blue-800">
              {shiftCode}
            </span>
          )}
          <span>{workStartTime || "08:00"} {workEndTime ? $ui("– {{value0}}", { value0: (workEndTime) }) : ""}</span>
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-muted rounded-full h-2 mb-3 overflow-hidden border border-border">
        <div
          className={`h-full transition-all duration-500 rounded-full ${
            isCheckedOut
              ? "bg-emerald-500"
              : isCheckedIn
              ? "bg-gradient-to-r from-primary to-primary"
              : "bg-slate-300 dark:bg-slate-600"
          }`}
          style={{ width: `${Math.min(100, Math.max(0, shiftProgress ?? (isCheckedIn ? 50 : 0)))}%` }}
        />
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-muted border border-border rounded-lg p-2 text-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase block tracking-wider">{$ui("Punch In")}</span>
          <span className="text-[13px] sm:text-[14px] font-bold font-mono text-foreground mt-0.5 block">{clockInDisplay}</span>
        </div>
        <div className="bg-muted border border-border rounded-lg p-2 text-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase block tracking-wider">{$ui("Punch Out")}</span>
          <span className="text-[13px] sm:text-[14px] font-bold font-mono text-foreground mt-0.5 block">{clockOutDisplay}</span>
        </div>
        <div className="bg-muted border border-border rounded-lg p-2 text-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase block tracking-wider">{$ui("Logged")}</span>
          <span className="text-[13px] sm:text-[14px] font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block">{loggedDisplay}</span>
        </div>
      </div>
    </div>
  );
});

