import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";

interface AttendanceRowPunchCellProps {
  record: AttendanceRecord;
  hasClockIn: boolean;
  hasClockOut: boolean;
  isRowFourPunch?: boolean;
  canManage?: boolean;
  onEditRecord: (record: AttendanceRecord) => void;
}

export const AttendanceRowPunchCell = memo(function AttendanceRowPunchCell({
  record: r,
  hasClockIn,
  hasClockOut,
  isRowFourPunch = false,
  canManage = false,
  onEditRecord,
}: AttendanceRowPunchCellProps) {
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  const isTimeRequest = Boolean(r.notes?.includes("[Time Request]"));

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
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg transition-all ${
            isTimeRequest
              ? "border border-red-500 bg-red-50/50 dark:bg-red-950/30 text-gray-900 dark:text-slate-100 shadow-2xs"
              : ""
          }`}
          title={isTimeRequest ? (r.notes || "Adjusted via Time Request") : undefined}
        >
          <span className={hasClockIn ? "font-semibold text-gray-900 dark:text-slate-100" : "text-gray-400 dark:text-slate-500"}>
            {hasClockIn ? formatTime(r.clock_in) : "—"}
          </span>
          <span className={`text-[10px] ${isTimeRequest ? "text-red-400 font-bold" : "text-gray-400"}`}>→</span>
          <span className={hasClockOut ? "font-semibold text-gray-900 dark:text-slate-100" : "text-gray-400 dark:text-slate-500"}>
            {hasClockOut ? formatTime(r.clock_out) : "—"}
          </span>
          {hasClockIn && hasClockOut && (
            <span className={`text-[10px] font-semibold ${isTimeRequest ? "text-red-600 dark:text-red-400" : "text-gray-500 dark:text-slate-400"}`}>
              ({netHours})
            </span>
          )}
        </div>

        {isTimeRequest && (
          <span
            onClick={handleTimeRequestClick}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-tight text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60 border border-red-500 dark:border-red-500 shadow-2xs shrink-0 select-none cursor-pointer hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
            title={r.notes || "Click to view Time Requests"}
          >
            <i className="ri-history-line text-[9px] text-red-500" />
            Time Request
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
