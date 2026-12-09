import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { AttendanceRecord } from "../types";
import { formatTime } from "../constants";
import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { OutsideWorkChip } from "./OutsideWorkChip";
import { AutoCheckoutChip } from "./AutoCheckoutChip";

interface AttendanceCardPunchesProps {
  record: AttendanceRecord;
  isWorkingNow: boolean;
}

export function AttendanceCardPunches({ record: r, isWorkingNow }: AttendanceCardPunchesProps) {
  const $ui = useAppUiText();
  const isTR = Boolean(r.notes?.includes("[Time Request]"));
  const isRej = isTR && Boolean(
    r.notes?.toLowerCase().includes("reject") ||
    (r.status === "absent" && r.notes?.toLowerCase().includes("reject"))
  );
  const isLate = isTR && (r.status === "late" || Boolean(r.late_minutes && r.late_minutes > 0));
  let panelClasses = "border border-border bg-muted";
  let badgeClasses = "bg-emerald-600 dark:bg-emerald-700";
  if (isTR) {
    panelClasses = "border border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-2xs";
    if (isRej) {
      panelClasses = "border border-red-500 bg-red-50/40 dark:bg-red-950/20 shadow-2xs";
      badgeClasses = "bg-red-600 dark:bg-red-700";
    } else if (isLate) {
      panelClasses = "border border-orange-500 bg-orange-50/40 dark:bg-orange-950/20 shadow-2xs";
      badgeClasses = "bg-orange-500 dark:bg-orange-600";
    }
  }

  return (
    <div className={`grid grid-cols-2 gap-2 p-3 rounded-2xl mb-3 text-center transition-all ${panelClasses}`}>
      {isTR && (
        <div className="col-span-2 flex justify-center pb-0.5">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold text-white shadow-2xs ${badgeClasses}`}>
            <i className={`${isRej ? "ri-close-circle-line" : "ri-history-line"} text-[9px]`} />
            {isRej ? $ui("Rejected") : $ui("Time Request")}
          </span>
        </div>
      )}
      <div>
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Check In")}</span>
        <p className="font-extrabold text-foreground text-xs mt-0.5">{formatTime(r.clock_in)}</p>
      </div>
      <div>
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Check Out")}</span>
        <p className="font-extrabold text-foreground text-xs mt-0.5">
          {isWorkingNow ? <span className="text-sky-600 dark:text-sky-400 font-bold flex items-center justify-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />{$ui("Working")}</span> : formatTime(r.clock_out)}
        </p>
        <OutsideCheckoutChip record={r} />
        <OutsideWorkChip record={r} />
        <AutoCheckoutChip record={r} />
      </div>
    </div>
  );
}
