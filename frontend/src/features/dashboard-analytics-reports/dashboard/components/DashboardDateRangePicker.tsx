import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DateRange } from "../types";

function todayStr() {
  return new Date().toISOString().split("T")[0];
}
function daysAgoStr(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}
function firstOfMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

const PRESETS: { label: string; from: () => string; to: () => string }[] = [
  { label: "Today",        from: () => todayStr(),       to: () => todayStr() },
  { label: "Last 7 Days",  from: () => daysAgoStr(6),    to: () => todayStr() },
  { label: "Last 30 Days", from: () => daysAgoStr(29),   to: () => todayStr() },
  { label: "This Month",   from: () => firstOfMonthStr(), to: () => todayStr() },
];

interface DashboardDateRangePickerProps {
  dateRange: DateRange;
  onChange: (range: DateRange) => void;
}

export const DashboardDateRangePicker = memo(function DashboardDateRangePicker({
  dateRange,
  onChange,
}: DashboardDateRangePickerProps) {
  const $ui = useAppUiText();
  const [showCustom, setShowCustom] = useState(dateRange.label === "Custom");
  const [customFrom, setCustomFrom] = useState(dateRange.from);
  const [customTo, setCustomTo] = useState(dateRange.to);

  const handlePreset = (preset: (typeof PRESETS)[number]) => {
    setShowCustom(false);
    onChange({ from: preset.from(), to: preset.to(), label: preset.label });
  };

  const handleCustomApply = () => {
    if (!customFrom || !customTo) return;
    const from = customFrom <= customTo ? customFrom : customTo;
    const to   = customFrom <= customTo ? customTo   : customFrom;
    onChange({ from, to, label: "Custom" });
  };

  return (
    <div className="bg-white border border-border rounded-xl shadow-2xs p-3 sm:p-3.5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        <div className="flex items-center gap-1.5 mr-1.5 shrink-0 text-muted-foreground">
          <i className="ri-calendar-line text-sm" />
          <span className="text-[10.5px] font-bold uppercase tracking-wider">{$ui("Period")}</span>
        </div>

        {PRESETS.map((preset) => {
          const active = dateRange.label === preset.label;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePreset(preset)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                active
                  ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary"
                  : "bg-muted text-foreground hover:bg-accent hover:text-foreground border border-border"
              }`}
            >
              {$ui(preset.label)}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowCustom((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
            dateRange.label === "Custom" || showCustom
              ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary"
              : "bg-muted text-foreground hover:bg-accent border border-border"
          }`}
        >
          <i className="ri-calendar-2-line text-xs" />
          <span>{$ui("Custom")}</span>
        </button>
      </div>

      {showCustom && (
        <div className="flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border flex-wrap">
          <input
            type="date"
            value={customFrom}
            max={todayStr()}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="px-2.5 py-1 text-xs border border-border rounded-lg bg-white text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          />
          <span className="text-muted-foreground text-xs">{$ui("to")}</span>
          <input
            type="date"
            value={customTo}
            max={todayStr()}
            onChange={(e) => setCustomTo(e.target.value)}
            className="px-2.5 py-1 text-xs border border-border rounded-lg bg-white text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          />
          <button
            type="button"
            onClick={handleCustomApply}
            disabled={!customFrom || !customTo}
            className="px-3 py-1 text-xs bg-primary hover:bg-primary text-primary-foreground font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >{$ui("Apply")}</button>
        </div>
      )}
    </div>
  );
});
