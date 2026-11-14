import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { MissionDateRange } from "../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatDMY, formatDateToInput } from "../../utils/missionDateUtils";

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
  const $ui = useAppUiText();
  const [showCustom, setShowCustom] = useState(false);
  const todayIso = formatDateToInput(new Date());
  const [customFrom, setCustomFrom] = useState(dateRange.start || todayIso);
  const [customTo, setCustomTo] = useState(dateRange.end || todayIso);

  // Sync custom input values when dateRange changes or dropdown opens
  useEffect(() => {
    if (isOpen) {
      if (dateRange.start && dateRange.end) {
        setCustomFrom(dateRange.start);
        setCustomTo(dateRange.end);
      }
    } else {
      setShowCustom(false);
    }
  }, [isOpen, dateRange.start, dateRange.end]);

  const handleApplyCustom = () => {
    if (!customFrom || !customTo) return;
    let start = customFrom;
    let end = customTo;
    if (start > end) {
      [start, end] = [end, start];
    }
    const label = start === end ? formatDMY(start) : `${formatDMY(start)} - ${formatDMY(end)}`;
    onSelectPreset("custom", start, end, label);
    setShowCustom(false);
  };

  const currentYear = new Date().getFullYear();
  const isPresetActive = (presetKey: string) => {
    if (presetKey === "all") return !dateRange.start && !dateRange.end;
    if (presetKey === "this_year") return dateRange.start === `${currentYear}-01-01` && dateRange.end === `${currentYear}-12-31`;
    return false;
  };

  const isCustomActive = Boolean(
    dateRange.start &&
    dateRange.end &&
    !isPresetActive("this_year") &&
    dateRange.label !== "All Time" &&
    !dateRange.label.includes("Today")
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`px-3 py-1.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${
          dateRange.start || dateRange.end
            ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold"
            : "border-sky-400 bg-white text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30"
        }`}
      >
        <i className="ri-calendar-line text-xs" />
        <span className="truncate max-w-[170px]">{dateRange.label || $ui("Date Range")}</span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-72 rounded-xl shadow-xl bg-white border border-border py-1.5 z-40 animate-in fade-in-50 text-xs">
          {!showCustom ? (
            <>
              <button
                type="button"
                onClick={() => onSelectPreset("this_year")}
                className="w-full text-left px-3.5 py-1.5 text-foreground hover:bg-accent cursor-pointer flex items-center justify-between"
              >
                <span>{$ui("This Year (")}{currentYear})</span>
                {isPresetActive("this_year") && <i className="ri-check-line text-sky-600 font-bold" />}
              </button>
              <button
                type="button"
                onClick={() => onSelectPreset("this_month")}
                className="w-full text-left px-3.5 py-1.5 text-foreground hover:bg-accent cursor-pointer"
              >{$ui("This Month")}</button>
              <button
                type="button"
                onClick={() => onSelectPreset("last_month")}
                className="w-full text-left px-3.5 py-1.5 text-foreground hover:bg-accent cursor-pointer"
              >{$ui("Last Month")}</button>
              <button
                type="button"
                onClick={() => onSelectPreset("today")}
                className="w-full text-left px-3.5 py-1.5 text-foreground hover:bg-accent cursor-pointer"
              >{$ui("Today")}</button>
              <button
                type="button"
                onClick={() => onSelectPreset("all")}
                className="w-full text-left px-3.5 py-1.5 text-foreground hover:bg-accent cursor-pointer flex items-center justify-between"
              >
                <span>{$ui("All Time")}</span>
                {isPresetActive("all") && <i className="ri-check-line text-sky-600 font-bold" />}
              </button>

              <div className="border-t border-border my-1" />

              <button
                type="button"
                onClick={() => setShowCustom(true)}
                className={`w-full text-left px-3.5 py-2 cursor-pointer flex items-center justify-between group transition-colors ${
                  isCustomActive
                    ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold"
                    : "text-foreground hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:text-sky-600 dark:hover:text-sky-400"
                }`}
              >
                <div className="flex items-center gap-2">
                  <i className="ri-calendar-event-line text-sky-600 dark:text-sky-400 text-sm" />
                  <span>{$ui("Custom Range...")}</span>
                </div>
                <i className="ri-arrow-right-s-line text-muted-foreground group-hover:text-sky-600 text-sm" />
              </button>
            </>
          ) : (
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between pb-1.5 border-b border-border">
                <button
                  type="button"
                  onClick={() => setShowCustom(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <i className="ri-arrow-left-s-line text-sm" />
                  <span>{$ui("Presets")}</span>
                </button>
                <span className="text-[11px] font-bold text-foreground uppercase tracking-wide">{$ui("Custom Range")}</span>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-foreground mb-1">{$ui("From Date")}</label>
                  <DatePickerDMY
                    value={customFrom}
                    onChange={setCustomFrom}
                    placeholder="DD/MM/YYYY"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-foreground mb-1">{$ui("To Date")}</label>
                  <DatePickerDMY
                    value={customTo}
                    onChange={setCustomTo}
                    placeholder="DD/MM/YYYY"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustom(false)}
                  className="px-2.5 py-1 text-xs text-foreground hover:bg-accent rounded cursor-pointer"
                >{$ui("Cancel")}</button>
                <button
                  type="button"
                  onClick={handleApplyCustom}
                  disabled={!customFrom || !customTo}
                  className="px-3.5 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer disabled:opacity-50 transition-colors"
                >{$ui("Apply")}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
