import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DatePreset } from "../types";
import { AppIcon } from "@/shared/components/ui/app-icon";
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

  let displayDateStr = formatYMDToDMY(todayYMD);
  if (currentBounds) {
    displayDateStr = currentBounds.start === currentBounds.end
      ? formatYMDToDMY(currentBounds.start)
      : `${formatYMDToDMY(currentBounds.start)} - ${formatYMDToDMY(currentBounds.end)}`;
  }

  const isActive = Boolean(filterDatePreset && filterDatePreset !== "today");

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

  const groupClassName = isActive || isModalOpen
    ? "border-primary"
    : "border-input hover:border-ring/40";
  const labelClassName = isActive || isModalOpen
    ? "bg-primary text-primary-foreground"
    : "bg-card text-foreground hover:bg-accent";
  const arrowClassName = isActive || isModalOpen
    ? "text-primary-foreground hover:bg-white/10"
    : "text-muted-foreground hover:bg-accent hover:text-foreground";

  return (
    <div className="relative inline-flex items-center">
      <div className={`flex h-9 items-center overflow-hidden rounded-md border shadow-sm transition-colors ${groupClassName}`}>
        <button
          type="button"
          onClick={() => handleShift("prev")}
          title={$ui("Previous period")}
          aria-label={$ui("Previous period")}
          className={`flex h-full w-8 items-center justify-center border-r transition-colors cursor-pointer ${arrowClassName}`}
        >
          <AppIcon className="ri-arrow-left-s-line size-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsModalOpen((prev) => !prev)}
          aria-haspopup="dialog"
          aria-expanded={isModalOpen}
          className={`flex h-full items-center gap-1.5 px-3 transition-colors cursor-pointer select-none text-xs font-medium ${labelClassName}`}
        >
          <AppIcon className="ri-calendar-line size-4" />
          <span className="tabular-nums text-[11px]">{displayDateStr}</span>
        </button>

        <button
          type="button"
          onClick={() => handleShift("next")}
          title={$ui("Next period")}
          aria-label={$ui("Next period")}
          className={`flex h-full w-8 items-center justify-center border-l transition-colors cursor-pointer ${arrowClassName}`}
        >
          <AppIcon className="ri-arrow-right-s-line size-4" />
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
