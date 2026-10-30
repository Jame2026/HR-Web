import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TimeRequest } from "../../types";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import {
  EMPTY_EMPLOYEE_FILTERS, EMPLOYEE_FILTER_FIELDS, TIME_REQUEST_DATE_PRESETS,
  getEmployeeFilterValue, getTimeRequestDateRange,
  type EmployeeFilterKey, type EmployeeFilters, type TimeRequestDatePreset,
  type TimeRequestListFilterValue, type TimeRequestStatus,
} from "./timeRequestFilters";

interface Props {
  requests: TimeRequest[];
  value: TimeRequestListFilterValue;
  onChange: (value: TimeRequestListFilterValue) => void;
}

const buttonClass = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors";
const activeClass = "bg-[#253C7D] border-[#253C7D] text-white dark:bg-sky-600 dark:border-sky-600";
const inactiveClass = "bg-white dark:bg-slate-900 border-[#253C7D]/30 dark:border-slate-600 text-[#253C7D] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800";
const panelClass = "absolute right-0 top-full mt-2 z-50 overflow-y-auto rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl text-xs text-gray-700 dark:text-slate-200";
const applyClass = "rounded-md bg-[#253C7D] hover:bg-[#1a2d61] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer";
const cancelClass = "rounded-md border border-gray-200 dark:border-slate-700 px-3 py-1.5 text-xs hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer";

export function TimeRequestListFilters({ requests, value, onChange }: Props) {
  const [open, setOpen] = useState<"date" | "status" | "employee" | null>(null);
  const [draftPreset, setDraftPreset] = useState<TimeRequestDatePreset>("all");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [dateError, setDateError] = useState("");
  const [draftStatuses, setDraftStatuses] = useState<TimeRequestStatus[]>([]);
  const [draftEmployee, setDraftEmployee] = useState<EmployeeFilters>(EMPTY_EMPLOYEE_FILTERS);
  const [activeField, setActiveField] = useState<EmployeeFilterKey>("site");
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const statusOptions = useMemo(() => {
    const options: { value: TimeRequestStatus; label: string }[] = [
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
    ];
    if (requests.some((request) => request.status === "cancelled")) options.push({ value: "cancelled", label: "Cancelled" });
    return options;
  }, [requests]);

  const categories = useMemo(() => EMPLOYEE_FILTER_FIELDS.map((field) => ({
    ...field,
    options: Array.from(new Set(requests.map((request) => getEmployeeFilterValue(request, field.key)).filter(Boolean))).sort(),
  })).filter((field) => field.options.length > 0), [requests]);
  const activeCategory = categories.find((field) => field.key === activeField) || categories[0];
  const employeeFilterCount = Object.values(value.employee).reduce((count, selected) => count + selected.length, 0);
  const allStatusesSelected = statusOptions.every((option) => draftStatuses.includes(option.value));
  const dateLabel = value.dateRange
    ? `${formatYMDToDMY(value.dateRange.start)} - ${formatYMDToDMY(value.dateRange.end)}` : "All Date";

  useLayoutEffect(() => {
    if (!open) return;
    const positionPanel = () => {
      const panel = panelRef.current;
      if (!panel) return;
      panel.style.transform = "";
      const bounds = panel.getBoundingClientRect();
      const offset = Math.max(12 - bounds.left, Math.min(0, window.innerWidth - 12 - bounds.right));
      panel.style.transform = `translateX(${offset}px)`;
      panel.style.maxHeight = `${Math.max(160, window.innerHeight - bounds.top - 12)}px`;
    };
    positionPanel();
    window.addEventListener("resize", positionPanel);
    return () => window.removeEventListener("resize", positionPanel);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(null); };
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const toggleMenu = (menu: NonNullable<typeof open>) => {
    if (open === menu) { setOpen(null); return; }
    setDraftPreset(value.datePreset);
    setDraftStart(value.dateRange?.start || "");
    setDraftEnd(value.dateRange?.end || "");
    setDateError("");
    setDraftStatuses(value.statuses ?? statusOptions.map((option) => option.value));
    setDraftEmployee(value.employee);
    setOpen(menu);
  };

  const applyDate = () => {
    try {
      const dateRange = getTimeRequestDateRange(draftPreset, undefined, draftStart, draftEnd);
      onChange({ ...value, datePreset: draftPreset, dateRange });
      setOpen(null);
    } catch (error) {
      setDateError(error instanceof Error ? error.message : "Choose a valid date range.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2" ref={containerRef}>
      <div className="relative">
        <button type="button" title="Filter by adjustment date" aria-haspopup="dialog" aria-expanded={open === "date"}
          onClick={() => toggleMenu("date")} className={`${buttonClass} ${open === "date" || value.dateRange ? activeClass : inactiveClass}`}>
          <i className="ri-calendar-line" /><span>{dateLabel}</span><i className="ri-arrow-down-s-line" />
        </button>
        {open === "date" && (
          <div ref={panelRef} role="dialog" aria-label="Filter adjustment dates" className={`${panelClass} w-64 max-w-[calc(100vw-3rem)] p-2 space-y-1`}>
            {TIME_REQUEST_DATE_PRESETS.map((preset) => (
              <button type="button" key={preset.id} aria-pressed={draftPreset === preset.id}
                onClick={() => { setDraftPreset(preset.id); setDateError(""); }}
                className={`block w-full rounded-md px-3 py-1.5 text-left cursor-pointer ${draftPreset === preset.id ? activeClass : "bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700"}`}>
                {preset.label}
              </button>
            ))}
            {draftPreset === "custom" && (
              <div className="space-y-2 px-1 py-2">
                <label className="block">Start date
                  <input type="date" value={draftStart} onChange={(event) => setDraftStart(event.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2" />
                </label>
                <label className="block">End date
                  <input type="date" value={draftEnd} min={draftStart || undefined} onChange={(event) => setDraftEnd(event.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2" />
                </label>
              </div>
            )}
            {dateError && <p role="alert" className="p-1 text-rose-600 dark:text-rose-400">{dateError}</p>}
            <div className="flex gap-2 border-t border-gray-100 dark:border-slate-800 pt-2">
              <button type="button" onClick={applyDate} className={applyClass}>Apply</button>
              <button type="button" onClick={() => setOpen(null)} className={cancelClass}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      <div className="relative">
        <button type="button" aria-haspopup="dialog" aria-expanded={open === "status"} onClick={() => toggleMenu("status")}
          className={`${buttonClass} ${open === "status" || value.statuses !== null ? activeClass : inactiveClass}`}>
          <span>Status</span><i className="ri-arrow-down-s-line" />
        </button>
        {open === "status" && (
          <div ref={panelRef} role="dialog" aria-label="Filter request statuses" className={`${panelClass} w-44 p-3 space-y-2`}>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={allStatusesSelected} onChange={() => setDraftStatuses(allStatusesSelected ? [] : statusOptions.map((option) => option.value))} />All
            </label>
            {statusOptions.map((option) => (
              <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={draftStatuses.includes(option.value)} onChange={(event) => setDraftStatuses((previous) => event.target.checked
                  ? [...previous, option.value] : previous.filter((status) => status !== option.value))} />{option.label}
              </label>
            ))}
            <div className="flex gap-2 border-t border-gray-100 dark:border-slate-800 pt-2">
              <button type="button" className={applyClass} onClick={() => {
                onChange({ ...value, statuses: allStatusesSelected ? null : draftStatuses }); setOpen(null);
              }}>Apply</button>
              <button type="button" className={cancelClass} onClick={() => setOpen(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {(categories.length > 0 || employeeFilterCount > 0) && (
        <div className="relative">
          <button type="button" aria-haspopup="dialog" aria-expanded={open === "employee"} onClick={() => toggleMenu("employee")}
            className={`${buttonClass} ${open === "employee" || employeeFilterCount > 0 ? activeClass : inactiveClass}`}>
            <span>Filter{employeeFilterCount > 0 ? ` (${employeeFilterCount})` : ""}</span><i className="ri-arrow-down-s-line" />
          </button>
          {open === "employee" && (
            <div ref={panelRef} role="dialog" aria-label="Filter employee details" className={`${panelClass} w-96 max-w-[calc(100vw-3rem)] p-2`}>
              <div className="grid grid-cols-[8rem_1fr] gap-2">
                <div className="space-y-1">
                  {categories.map((field) => (
                    <button type="button" key={field.key} onClick={() => setActiveField(field.key)} aria-pressed={activeCategory?.key === field.key}
                      className={`flex w-full items-center justify-between gap-1 rounded-md p-2 text-left cursor-pointer ${activeCategory?.key === field.key ? activeClass : "hover:bg-gray-50 dark:hover:bg-slate-800"}`}>
                      <span>{field.label}{draftEmployee[field.key].length > 0 ? ` (${draftEmployee[field.key].length})` : ""}</span><i className="ri-arrow-right-s-line" />
                    </button>
                  ))}
                </div>
                {activeCategory && (
                  <div role="group" aria-label={activeCategory.label} className="max-h-56 overflow-y-auto border-l border-gray-100 dark:border-slate-800 pl-2 space-y-1">
                    {activeCategory.options.map((option) => (
                      <label key={option} className="flex items-start gap-2 rounded p-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800">
                        <input type="checkbox" className="mt-0.5 shrink-0" checked={draftEmployee[activeCategory.key].includes(option)}
                          onChange={(event) => setDraftEmployee((previous) => ({ ...previous, [activeCategory.key]: event.target.checked
                            ? [...previous[activeCategory.key], option] : previous[activeCategory.key].filter((item) => item !== option) }))} />
                        <span className="break-words min-w-0">{option}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2 border-t border-gray-100 dark:border-slate-800 pt-2">
                <button type="button" className={applyClass} onClick={() => { onChange({ ...value, employee: draftEmployee }); setOpen(null); }}>Apply</button>
                <button type="button" className={cancelClass} onClick={() => setOpen(null)}>Cancel</button>
                <button type="button" className={`${cancelClass} ml-auto`} onClick={() => {
                  setDraftEmployee(EMPTY_EMPLOYEE_FILTERS); onChange({ ...value, employee: EMPTY_EMPLOYEE_FILTERS }); setOpen(null);
                }}>Clear filters</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
