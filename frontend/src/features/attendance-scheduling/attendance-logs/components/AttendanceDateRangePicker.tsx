import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DatePreset } from "../types";
import {
  computeDateRangeBounds,
  formatYMDToDMY,
  shiftDateBounds,
} from "../hooks/attendanceDateRangeUtils";
import { AttendanceDateRangeModal } from "./AttendanceDateRangeModal";

interface AttendanceDateRangePickerProps {
  filterDatePreset: DatePreset;
  setFilterDatePreset: (preset: DatePreset) => void;
  singleDate: string;
  setSingleDate: (date: string) => void;
  fromDate: string;
  setFromDate: (date: string) => void;
  toDate: string;
  setToDate: (date: string) => void;
  todayYMD?: string;
}

export const AttendanceDateRangePicker = memo(function AttendanceDateRangePicker({
  filterDatePreset,
  setFilterDatePreset,
  singleDate,
  setSingleDate,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  todayYMD = new Date().toISOString().split("T")[0],
}: AttendanceDateRangePickerProps) {
  const $ui = useAppUiText();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Compute active bounds for display and shifting
  const currentBounds = computeDateRangeBounds(
    filterDatePreset,
    todayYMD,
    singleDate,
    fromDate,
    toDate
  );

  const displayDateStr = currentBounds
    ? (currentBounds.start === currentBounds.end
        ? formatYMDToDMY(currentBounds.start)
        : `${formatYMDToDMY(currentBounds.start)} - ${formatYMDToDMY(currentBounds.end)}`)
    : formatYMDToDMY(todayYMD);

  const handleShift = (direction: "prev" | "next") => {
    const shiftFromBounds = currentBounds || { start: todayYMD, end: todayYMD };
    const nextBounds = shiftDateBounds(shiftFromBounds, direction);
    setFilterDatePreset("custom_range");
    setFromDate(nextBounds.start);
    setToDate(nextBounds.end);
    setSingleDate(nextBounds.start);
  };

  const handleApply = (preset: DatePreset, from: string, to: string) => {
    setFilterDatePreset(preset);
    if (preset === "custom_range") {
      setFromDate(from);
      setToDate(to);
      setSingleDate(from);
    } else if (preset === "today") {
      setSingleDate(todayYMD);
      setFromDate(todayYMD);
      setToDate(todayYMD);
    }
  };

  return (
    <div className="relative inline-flex items-center">
      {/* Segmented Pill Navigator matching screenshot */}
      <div className="flex items-center h-8 bg-white border border-sky-400 dark:border-sky-500 rounded-full shadow-2xs overflow-hidden">
        {/* Left Arrow: Previous */}
        <button
          type="button"
          onClick={() => handleShift("prev")}
          title={$ui("Previous period")}
          className="h-full px-2 flex items-center justify-center text-sky-600 hover:text-sky-800 dark:text-sky-300 dark:hover:text-white hover:bg-sky-50 dark:hover:bg-slate-800 border-r border-sky-300 dark:border-sky-600 transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-s-line text-xs" />
        </button>

        {/* Center: Calendar + Date Range Display */}
        <button
          type="button"
          onClick={() => setIsModalOpen((prev) => !prev)}
          className="h-full px-3 flex items-center gap-1.5 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-xs font-semibold select-none"
        >
          <i className="ri-calendar-line text-xs text-sky-600 dark:text-sky-400" />
          <span className="tabular-nums font-medium text-[11px]">
            {displayDateStr}
          </span>
        </button>

        {/* Right Arrow: Next */}
        <button
          type="button"
          onClick={() => handleShift("next")}
          title={$ui("Next period")}
          className="h-full px-2 flex items-center justify-center text-sky-600 hover:text-sky-800 dark:text-sky-300 dark:hover:text-white hover:bg-sky-50 dark:hover:bg-slate-800 border-l border-sky-300 dark:border-sky-600 transition-colors cursor-pointer"
        >
          <i className="ri-arrow-right-s-line text-xs" />
        </button>
      </div>

      {/* Popover Date Range Modal */}
      <AttendanceDateRangeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        preset={filterDatePreset}
        fromDate={fromDate || currentBounds?.start || todayYMD}
        toDate={toDate || currentBounds?.end || todayYMD}
        todayYMD={todayYMD}
        onApply={handleApply}
      />
    </div>
  );
});
