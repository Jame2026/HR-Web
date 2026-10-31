import { memo, useMemo } from "react";
import type { TimeRequest } from "../../types";

interface TimeRequestOverviewCardProps {
  request: TimeRequest;
}

function parseDateSegments(dateStr?: string | null) {
  if (!dateStr) return { weekday: "—", day: "—", monthYear: "—" };
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return { weekday: "—", day: "—", monthYear: "—" };
  const weekday = d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
  const day = String(d.getDate()).padStart(2, "0");
  const monthYear = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return { weekday, day, monthYear };
}

function formatTime(timeStr?: string | null) {
  if (!timeStr) return "—";
  const parts = timeStr.slice(0, 5).split(":");
  if (parts.length < 2) return timeStr;
  let [h, m] = parts.map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

function calcDuration(timeIn?: string | null, timeOut?: string | null) {
  if (!timeIn || !timeOut) return "—";
  const [h1, m1] = timeIn.slice(0, 5).split(":").map(Number);
  const [h2, m2] = timeOut.slice(0, 5).split(":").map(Number);
  const diff = h2 * 60 + m2 - (h1 * 60 + m1);
  if (isNaN(diff) || diff <= 0) return "—";
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hours}h ${mins.toString().padStart(2, "0")}m`;
}

export const TimeRequestOverviewCard = memo(function TimeRequestOverviewCard({ request: r }: TimeRequestOverviewCardProps) {
  const dateSegments = useMemo(() => parseDateSegments(r.date), [r.date]);
  const inTimeFormatted = formatTime(r.requested_time_in);
  const outTimeFormatted = formatTime(r.requested_time_out);
  const duration = calcDuration(r.requested_time_in, r.requested_time_out);

  const requestTypeLabel =
    r.request_type === "both"
      ? "Time In & Out Adjustment"
      : r.request_type === "in"
        ? "Time In Adjustment"
        : "Time Out Adjustment";

  return (
    <div className="space-y-2.5">
      {/* Hero Overview Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 sm:p-3 shadow-2xs">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="shrink-0 text-center px-2 py-1 sm:px-2.5 sm:py-1 bg-slate-50 dark:bg-slate-800/60 rounded-md border border-slate-100 dark:border-slate-800 min-w-[48px] sm:min-w-[54px]">
            <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {dateSegments.weekday}
            </p>
            <p className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight my-0.5">
              {dateSegments.day}
            </p>
            <p className="text-[9px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
              {dateSegments.monthYear}
            </p>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
              {requestTypeLabel}
            </h2>

            <div className="flex items-center gap-2.5 sm:gap-4 mt-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <i className="ri-checkbox-circle-fill text-xs" />
                In {inTimeFormatted}
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                <i className="ri-logout-circle-r-line text-xs" />
                Out {outTimeFormatted}
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <i className="ri-time-line text-xs" />
                {duration}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Time Information Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs overflow-hidden">
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
          <i className="ri-time-line text-[#253C7D] dark:text-blue-400 text-xs" />
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">
            Time Information
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800 py-1.5 px-1">
          <div className="py-1 px-2 text-center">
            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Check-in Time
            </p>
            <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
              {inTimeFormatted}
            </p>
          </div>

          <div className="py-1 px-2 text-center">
            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Check-out Time
            </p>
            <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
              {outTimeFormatted}
            </p>
          </div>

          <div className="py-1 px-2 text-center">
            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Total Duration
            </p>
            <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
              {duration}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});
