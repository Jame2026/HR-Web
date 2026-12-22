import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DatePreset } from "../types";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import {
  computeDateRangeBounds,
  formatYMDToDMY,
  shiftDateBounds,
  type DateBounds,
} from "../hooks/attendanceDateRangeUtils";
import { AttendanceDateRangeModal } from "./AttendanceDateRangeModal";

interface AttendanceDateRangePickerProps {
  emptyLabel?: string;
  filterDatePreset: DatePreset;
  setFilterDatePreset: (preset: DatePreset) => void;
  singleDate: string;
  setSingleDate?: (date: string) => void;
  fromDate: string;
  setFromDate?: (date: string) => void;
  toDate: string;
  setToDate?: (date: string) => void;
  todayYMD?: string;
  /** Override arrow behaviour, e.g. to step a whole month instead of a day range. */
  onPeriodShift?: (direction: "prev" | "next") => void;
  /** Notified with the resolved bounds after a preset or custom range is applied. */
  onApplyRange?: (bounds: DateBounds) => void;
  /** "plain" keeps the collapsed control subtle when the range is owned by the caller. */
  variant?: "default" | "plain";
}

export const AttendanceDateRangePicker = memo(function AttendanceDateRangePicker({
  filterDatePreset,
  setFilterDatePreset,
  singleDate,
  setSingleDate = () => {},
  fromDate,
  setFromDate = () => {},
  toDate,
  setToDate = () => {},
  emptyLabel,
  todayYMD = new Date().toISOString().split("T")[0],
  onPeriodShift,
  onApplyRange,
  variant = "default",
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
  if (filterDatePreset === "all") {
    displayDateStr = emptyLabel ?? $ui("All Dates");
  } else if (currentBounds) {
    displayDateStr = currentBounds.start === currentBounds.end
      ? formatYMDToDMY(currentBounds.start)
      : `${formatYMDToDMY(currentBounds.start)} - ${formatYMDToDMY(currentBounds.end)}`;
  }

  const isActive =
    variant === "default" &&
    Boolean(filterDatePreset && filterDatePreset !== "today");

  const handleShift = (direction: "prev" | "next") => {
    if (onPeriodShift) {
      onPeriodShift(direction);
      return;
    }
    const shiftFromBounds = currentBounds || { start: todayYMD, end: todayYMD };
    const nextBounds = shiftDateBounds(shiftFromBounds, direction);
    setFilterDatePreset("custom_range");
    setFromDate(nextBounds.start);
    setToDate(nextBounds.end);
    setSingleDate(nextBounds.start);
  };

  const handleApply = (preset: DatePreset, from: string, to: string) => {
    setFilterDatePreset(preset);
    let resolved: DateBounds | null = null;
    if (preset === "all") {
      setFromDate("");
      setToDate("");
    } else if (preset === "custom_range") {
      setFromDate(from);
      setToDate(to);
      setSingleDate(from);
      resolved = { start: from, end: to };
    } else if (preset === "today") {
      setSingleDate(todayYMD);
      setFromDate(todayYMD);
      setToDate(todayYMD);
      resolved = { start: todayYMD, end: todayYMD };
    } else {
      resolved = computeDateRangeBounds(preset, todayYMD, singleDate, fromDate, toDate);
    }
    if (resolved) onApplyRange?.(resolved);
  };

  const isPlain = variant === "plain";
  const labelClassName = isModalOpen || (!isPlain && isActive) ? "bg-muted" : "bg-card dark:bg-secondary";
  const arrowClassName = "text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <Popover open={isModalOpen} onOpenChange={setIsModalOpen}>
      <div className="relative inline-flex items-center">
        <div className="flex h-9 items-center overflow-hidden rounded-lg border border-input bg-card shadow-sm dark:bg-secondary md:h-10">
          <button
            type="button"
            onClick={() => handleShift("prev")}
            title={$ui("Previous period")}
            aria-label={$ui("Previous period")}
            className={`flex h-full w-8 items-center justify-center border-r transition-colors cursor-pointer ${arrowClassName}`}
          >
            <AppIcon className="ri-arrow-left-s-line size-4" />
          </button>

          <PopoverTrigger asChild>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isModalOpen}
              className={`flex h-full items-center gap-1.5 px-3 transition-colors cursor-pointer select-none text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${labelClassName}`}
            >
              <AppIcon className="ri-calendar-line size-4" />
              <span className="tabular-nums text-[11px]">{displayDateStr}</span>
            </button>
          </PopoverTrigger>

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

        <PopoverContent
          align={isPlain ? "end" : "start"}
          sideOffset={8}
          className="w-[340px] max-w-[calc(100vw-24px)] rounded-xl border border-border bg-card p-4 shadow-2xl sm:w-[380px]"
        >
          <AttendanceDateRangeModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            preset={filterDatePreset}
            fromDate={fromDate || currentBounds?.start || todayYMD}
            toDate={toDate || currentBounds?.end || todayYMD}
            todayYMD={todayYMD}
            onApply={handleApply}
            align={isPlain ? "right" : "left"}
          />
        </PopoverContent>
      </div>
    </Popover>
  );
});
