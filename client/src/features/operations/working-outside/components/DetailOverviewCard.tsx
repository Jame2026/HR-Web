import React from "react";
import type { DateSegments } from "../types";

interface DetailOverviewCardProps {
  dateSegments: DateSegments;
  workType: string;
  inTime: string;
  outTime: string;
  duration: string;
}

export function DetailOverviewCard({
  dateSegments,
  workType,
  inTime,
  outTime,
  duration,
}: DetailOverviewCardProps) {
  const { weekday, day, monthYear } = dateSegments;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 sm:p-3 shadow-2xs">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="shrink-0 text-center px-2 py-1 sm:px-2.5 sm:py-1 bg-slate-50 dark:bg-slate-800/60 rounded-md border border-slate-100 dark:border-slate-800 min-w-[48px] sm:min-w-[54px]">
          <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {weekday}
          </p>
          <p className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight my-0.5">
            {day}
          </p>
          <p className="text-[9px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
            {monthYear}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
            {workType}
          </h2>

          <div className="flex items-center gap-2.5 sm:gap-4 mt-1 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <i className="ri-checkbox-circle-fill text-xs" />
              In {inTime}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
              <i className="ri-logout-circle-r-line text-xs" />
              Out {outTime}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              <i className="ri-time-line text-xs" />
              {duration}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

