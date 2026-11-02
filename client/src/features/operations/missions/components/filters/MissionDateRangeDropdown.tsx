import React from "react";
import type { MissionDateRange } from "../../types";

interface MissionDateRangeDropdownProps {
  isOpen: boolean;
  onToggle: () => void;
  dateRange: MissionDateRange;
  onSelectPreset: (preset: string, start?: string, end?: string, label?: string) => void;
}

export const MissionDateRangeDropdown: React.FC<MissionDateRangeDropdownProps> = ({
  isOpen,
  onToggle,
  dateRange,
  onSelectPreset,
}) => {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="px-3 py-1.5 rounded-full border border-sky-400 bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
      >
        <i className="ri-calendar-line text-xs" />
        <span className="truncate max-w-[170px]">{dateRange.label}</span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-60 rounded-xl shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 z-30 animate-in fade-in-50">
          <button
            type="button"
            onClick={() => onSelectPreset("this_year")}
            className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
          >
            This Year (2026)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("this_month")}
            className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("last_month")}
            className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
          >
            Last Month
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("today")}
            className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset("all")}
            className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
          >
            All Time
          </button>
        </div>
      )}
    </div>
  );
};

