/* eslint-disable react-refresh/only-export-components */
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";

export const DATE_PRESETS = [
  { id: "all", label: "All Date" },
  { id: "today", label: "Today" },
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "this_year", label: "This year" },
  { id: "last_year", label: "Last year" },
  { id: "custom", label: "Custom range" },
];

interface DisciplinaryDateFilterProps {
  filterDateOption: string;
  setFilterDateOption: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
}

export const DisciplinaryDateFilter = memo(function DisciplinaryDateFilter({
  filterDateOption,
  setFilterDateOption,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
}: DisciplinaryDateFilterProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [tempOption, setTempOption] = useState(filterDateOption);
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleOpen = () => {
    setTempOption(filterDateOption);
    setTempStart(startDate);
    setTempEnd(endDate);
    setIsOpen(!isOpen);
  };

  const handleSelectPreset = (presetId: string) => {
    setTempOption(presetId);
    if (presetId !== "custom") {
      setFilterDateOption(presetId);
      setStartDate("");
      setEndDate("");
      setIsOpen(false);
    }
  };

  const handleApplyCustom = () => {
    setFilterDateOption("custom");
    setStartDate(tempStart);
    setEndDate(tempEnd);
    setIsOpen(false);
  };

  const handleCancel = () => {
    setTempOption(filterDateOption);
    setTempStart(startDate);
    setTempEnd(endDate);
    setIsOpen(false);
  };

  const getLabel = () => {
    const currentYear = new Date().getFullYear();
    if (filterDateOption === "custom") {
      if (startDate && endDate) return `${formatDMY(startDate)} - ${formatDMY(endDate)}`;
      if (startDate) return `From ${formatDMY(startDate)}`;
      if (endDate) return `Until ${formatDMY(endDate)}`;
      return "Custom range";
    }
    if (startDate && endDate) {
      return `${formatDMY(startDate)} - ${formatDMY(endDate)}`;
    }
    if (filterDateOption === "this_year") {
      return `01/01/${currentYear} - 31/12/${currentYear}`;
    }
    if (filterDateOption === "last_year") {
      return `01/01/${currentYear - 1} - 31/12/${currentYear - 1}`;
    }
    const found = DATE_PRESETS.find((p) => p.id === filterDateOption);
    return found ? found.label : `01/01/${currentYear} - 31/12/${currentYear}`;
  };

  const isActive = isOpen || filterDateOption !== "all";

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={handleOpen}
        className={`px-3 py-1 text-xs rounded-full flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs font-medium border ${
          isActive
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-white text-foreground border-input hover:bg-accent"
        }`}
      >
        <i className={`ri-calendar-line text-xs ${isActive ? "text-white" : "text-primary"}`} />
        <span>{$ui(getLabel())}</span>
        <i className={`ri-arrow-down-s-line text-xs ${isActive ? "text-white/80" : "text-muted-foreground"}`} />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-8 w-60 rounded-md bg-white border border-border shadow-xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1.5 text-xs font-sans"
        >
          {DATE_PRESETS.map((p) => {
            const isSelected = tempOption === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`w-full text-left px-3 py-1.5 rounded text-xs transition-colors cursor-pointer block ${
                  isSelected
                    ? "bg-primary text-primary-foreground font-medium"
                    : "bg-muted hover:bg-accent text-foreground"
                }`}
              >
                {$ui(p.label)}
              </button>
            );
          })}

          {tempOption === "custom" && (
            <div className="pt-2 pb-1 space-y-2 border-t border-border mt-1">
              <div>
                <label className="text-[10px] text-muted-foreground font-medium block mb-0.5">{$ui("Start Date")}</label>
                <DatePickerDMY
                  value={tempStart}
                  onChange={setTempStart}
                  className="w-full text-xs border border-input rounded px-2 py-1 bg-white focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground font-medium block mb-0.5">{$ui("End Date")}</label>
                <DatePickerDMY
                  value={tempEnd}
                  onChange={setTempEnd}
                  className="w-full text-xs border border-input rounded px-2 py-1 bg-white focus:outline-none focus:border-primary"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-2.5 py-1 rounded border border-input bg-white hover:bg-accent text-foreground text-xs font-medium cursor-pointer"
                >{$ui("Cancel")}</button>
                <button
                  type="button"
                  onClick={handleApplyCustom}
                  className="px-3 py-1 rounded bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium cursor-pointer transition-colors"
                >{$ui("Apply")}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
