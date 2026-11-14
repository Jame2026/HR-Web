import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatDMY } from "../dateUtils";

const DATE_OPTIONS = [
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

interface EmployeesAllDateFilterProps {
  selectedOption?: string;
  onApplyDateFilter?: (optionId: string) => void;
}

export const EmployeesAllDateFilter = memo(function EmployeesAllDateFilter({
  selectedOption = "all",
  onApplyDateFilter,
}: EmployeesAllDateFilterProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [tempSelected, setTempSelected] = useState(
    selectedOption.startsWith("custom:") ? "custom" : selectedOption
  );
  const [startDate, setStartDate] = useState(() => {
    if (selectedOption.startsWith("custom:")) {
      return selectedOption.split(":")[1] || "";
    }
    return "";
  });
  const [endDate, setEndDate] = useState(() => {
    if (selectedOption.startsWith("custom:")) {
      return selectedOption.split(":")[2] || "";
    }
    return "";
  });

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleOpen = () => {
    const isCustom = selectedOption.startsWith("custom:");
    setTempSelected(isCustom ? "custom" : selectedOption);
    if (isCustom) {
      const parts = selectedOption.split(":");
      setStartDate(parts[1] || "");
      setEndDate(parts[2] || "");
    }
    setIsOpen(!isOpen);
  };

  const handleApply = () => {
    if (onApplyDateFilter) {
      if (tempSelected === "custom") {
        if (startDate || endDate) {
          onApplyDateFilter(`custom:${startDate}:${endDate}`);
        } else {
          onApplyDateFilter("all");
        }
      } else {
        onApplyDateFilter(tempSelected);
      }
    }
    setIsOpen(false);
  };

  const handleCancel = () => {
    const isCustom = selectedOption.startsWith("custom:");
    setTempSelected(isCustom ? "custom" : selectedOption);
    setIsOpen(false);
  };

  const getLabel = () => {
    if (selectedOption.startsWith("custom:")) {
      const parts = selectedOption.split(":");
      if (parts[1] && parts[2]) return `${formatDMY(parts[1])} ~ ${formatDMY(parts[2])}`;
      if (parts[1]) return tx('From {{date}}', { date: formatDMY(parts[1]) });
      if (parts[2]) return tx('Until {{date}}', { date: formatDMY(parts[2]) });
      return tx("Custom range");
    }
    const matched = DATE_OPTIONS.find((o) => o.id === selectedOption);
    return tx(matched ? matched.label : "All Date");
  };

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={handleOpen}
        className={`h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
          isOpen || selectedOption !== "all"
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-white hover:bg-primary/5"
        }`}
      >
        <i className="ri-calendar-line text-xs" />
        <span>{$ui(getLabel())}</span>
        <i className="ri-arrow-down-s-line text-xs opacity-80" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-8 w-56 rounded-md bg-white border border-border shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1 text-xs"
        >
          {DATE_OPTIONS.map((opt) => {
            const isSelected = tempSelected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTempSelected(opt.id)}
                className={`w-full text-left px-3 py-1.5 rounded text-xs transition-colors cursor-pointer block ${
                  isSelected
                    ? "bg-primary text-primary-foreground font-medium"
                    : "bg-muted hover:bg-accent text-foreground"
                }`}
              >
                {tx(opt.label)}
              </button>
            );
          })}

          {tempSelected === "custom" && (
            <div className="pt-2 pb-1 px-1 space-y-2 border-t border-border mt-1">
              <div>
                <label className="text-[10px] text-muted-foreground font-medium block mb-0.5">{tx("Start Date")}</label>
                <DatePickerDMY
                  value={startDate}
                  onChange={(iso) => setStartDate(iso)}
                  className="w-full text-xs border border-input rounded px-2 py-1 bg-white focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground font-medium block mb-0.5">{tx("End Date")}</label>
                <DatePickerDMY
                  value={endDate}
                  onChange={(iso) => setEndDate(iso)}
                  className="w-full text-xs border border-input rounded px-2 py-1 bg-white focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleApply}
              className="px-3 py-1 rounded bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium transition-colors cursor-pointer"
            >{tx("Apply")}</button>
            <button
              type="button"
              onClick={handleCancel}
              className="px-3 py-1 rounded border border-input bg-white hover:bg-accent text-foreground text-xs font-medium transition-colors cursor-pointer"
            >{tx("Cancel")}</button>
          </div>
        </div>
      )}
    </div>
  );
});
