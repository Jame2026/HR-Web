import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";

interface AttendanceRowPunchCellProps {
  record: AttendanceRecord;
  hasClockIn: boolean;
  hasClockOut: boolean;
  isRowFourPunch?: boolean;
  canManage?: boolean;
  isLate?: boolean;
  onEditRecord: (record: AttendanceRecord) => void;
}

export const AttendanceRowPunchCell = memo(function AttendanceRowPunchCell({
  record: r,
  hasClockIn,
  hasClockOut,
  isRowFourPunch = false,
  canManage = false,
  isLate,
  onEditRecord,
}: AttendanceRowPunchCellProps) {
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  const isTimeRequest = Boolean(r.notes?.includes("[Time Request]"));
  const isRejected = isTimeRequest && Boolean(
    r.notes?.toLowerCase().includes("reject") ||
    (r.status === "absent" && r.notes?.toLowerCase().includes("reject"))
  );
  const isRecordLate = isLate !== undefined
    ? isLate
    : (r.status === "late" || Boolean(r.late_minutes && r.late_minutes > 0));

  const isLateOrRejected = isRecordLate || isRejected;

  const handleTimeRequestClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = new URL(window.location.href);
    url.searchParams.set("view", "time-requests");
    window.history.pushState({}, "", url.toString());
    window.dispatchEvent(new CustomEvent("navigate-attendance-view", { detail: "time-requests" }));
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <td className="py-2.5 px-3 whitespace-nowrap">
      <div className="flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-slate-300 font-sans">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-bold transition-all select-none shadow-2xs ${
            isTimeRequest
              ? isRejected
                ? "bg-red-600 text-white"
                : isRecordLate
                  ? "bg-orange-500 text-white"
                  : "bg-emerald-600 text-white"
              : ""
          }`}
          title={isTimeRequest ? (r.notes || `Adjusted via Time Request (${isRejected ? "Rejected" : isRecordLate ? "Late" : "On Time"})`) : undefined}
        >
          <span className={isTimeRequest ? "font-bold text-white" : (hasClockIn ? "font-semibold text-gray-900 dark:text-slate-100" : "text-gray-400 dark:text-slate-500")}>
            {hasClockIn ? formatTime(r.clock_in) : "—"}
          </span>
          <span className={isTimeRequest ? "text-white/80 font-bold text-[10px]" : "text-gray-400 text-[10px]"}>→</span>
          <span className={isTimeRequest ? "font-bold text-white" : (hasClockOut ? "font-semibold text-gray-900 dark:text-slate-100" : "text-gray-400 dark:text-slate-500")}>
            {hasClockOut ? formatTime(r.clock_out) : "—"}
          </span>
          {hasClockIn && hasClockOut && (
            <span className={isTimeRequest ? "text-white/90 text-[10px] font-semibold" : "text-[10px] font-semibold text-gray-500 dark:text-slate-400"}>
              ({netHours})
            </span>
          )}
        </div>

        {isTimeRequest && (
          <span
            onClick={handleTimeRequestClick}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold text-white shadow-2xs shrink-0 select-none cursor-pointer transition-colors ${
              isRejected
                ? "bg-red-600 hover:bg-red-700"
                : isRecordLate
                  ? "bg-orange-500 hover:bg-orange-600"
                  : "bg-emerald-600 hover:bg-emerald-700"
            }`}
            title={r.notes || `Adjusted via Time Request (${isRejected ? "Rejected" : isRecordLate ? "Late" : "On Time"})`}
          >
            <i className={`${isRejected ? "ri-close-circle-line" : "ri-history-line"} text-[10px]`} />
            {isRejected ? "Rejected" : "Time Request"}
          </span>
        )}

        {canManage && (
          <button
            type="button"
            onClick={() => onEditRecord(r)}
            className="p-0.5 text-gray-400 hover:text-[#253C7D] dark:hover:text-sky-400 cursor-pointer rounded hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors ml-0.5"
            title="Edit Punch"
          >
            <i className="ri-edit-line text-[11px]" />
          </button>
        )}
      </div>
    </td>
  );
});
