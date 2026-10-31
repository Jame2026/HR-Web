import React from "react";

interface DetailTimeCardProps {
  inTime: string;
  outTime: string;
  duration: string;
}

export function DetailTimeCard({ inTime, outTime, duration }: DetailTimeCardProps) {
  return (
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
            {inTime}
          </p>
        </div>

        <div className="py-1 px-2 text-center">
          <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
            Check-out Time
          </p>
          <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
            {outTime}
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
  );
}

