import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { BU_DEFAULT_JOB_STATUSES } from "../constants";

interface EmployeesJobStatusFilterProps {
  selectedJobStatuses?: string[];
  jobStatuses?: string[];
  onApplyJobStatusFilter?: (selected: string[]) => void;
}

export const EmployeesJobStatusFilter = memo(function EmployeesJobStatusFilter({
  selectedJobStatuses = [],
  jobStatuses: rawJobStatuses = [],
  onApplyJobStatusFilter,
}: EmployeesJobStatusFilterProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  // Use DB data when available; fall back to hardcoded list if DB table is empty
  const jobStatuses = rawJobStatuses.length > 0 ? rawJobStatuses : BU_DEFAULT_JOB_STATUSES;
  const [isOpen, setIsOpen] = useState(false);
  const [tempSelected, setTempSelected] = useState<string[]>(selectedJobStatuses);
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
    setTempSelected(selectedJobStatuses);
    setIsOpen(!isOpen);
  };

  const isAllSelected = tempSelected.length === 0 || tempSelected.length === jobStatuses.length;

  const handleToggleAll = () => {
    setTempSelected([]);
  };

  const handleToggleItem = (st: string) => {
    if (isAllSelected && tempSelected.length === 0) {
      setTempSelected([st]);
      return;
    }

    if (tempSelected.includes(st)) {
      const next = tempSelected.filter((t) => t !== st);
      setTempSelected(next);
    } else {
      setTempSelected([...tempSelected, st]);
    }
  };

  const handleApply = () => {
    if (onApplyJobStatusFilter) {
      onApplyJobStatusFilter(tempSelected);
    }
    setIsOpen(false);
  };

  const isActive = selectedJobStatuses.length > 0;
  const label = isActive
    ? selectedJobStatuses.length === 1
      ? tx(selectedJobStatuses[0])
      : tx('{{count}} Job Statuses', { count: selectedJobStatuses.length })
    : tx("Job Status");

  return (
    <div className="relative" ref={popoverRef}>
      {/* Trigger Button matching Screenshot */}
      <button
        type="button"
        onClick={handleOpen}
        className={`h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
          isOpen || isActive
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-white hover:bg-primary/5"
        }`}
      >
        <span>{$ui(label)}</span>
        <i className="ri-arrow-down-s-line text-xs opacity-90" />
      </button>

      {/* Popover matching Screenshot */}
      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-8 w-48 rounded-lg bg-white border border-border shadow-2xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-2 text-xs"
        >
          {/* Scrollable Checkbox List */}
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {/* All Checkbox */}
            <label className="flex items-center gap-2.5 px-2 py-1 rounded hover:bg-accent cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleToggleAll}
                className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
              />
              <span className="text-xs text-foreground font-medium">{tx("All")}</span>
            </label>

            {/* BU Job Status Items */}
            {jobStatuses.map((st) => {
              const checked = !isAllSelected && tempSelected.includes(st);
              return (
                <label
                  key={tx(st)}
                  className="flex items-center gap-2.5 px-2 py-1 rounded hover:bg-accent cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleItem(st)}
                    className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
                  />
                  <span className="text-xs text-foreground">{tx(st)}</span>
                </label>
              );
            })}
          </div>

          {/* Bottom Apply Action */}
          <div className="pt-2 border-t border-border flex items-center justify-between">
            <button
              type="button"
              onClick={handleApply}
              className="px-3.5 py-1 rounded bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <i className="ri-filter-fill text-xs" />
              <span>{tx("Apply")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTempSelected([]);
                if (onApplyJobStatusFilter) onApplyJobStatusFilter([]);
                setIsOpen(false);
              }}
              className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
            >{tx("Reset")}</button>
          </div>
        </div>
      )}
    </div>
  );
});
