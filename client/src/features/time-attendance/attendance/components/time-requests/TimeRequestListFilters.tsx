import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TimeRequest, WorkLocation } from "../../types";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import { FilterFlyoutMenu } from "../filters/FilterFlyoutMenu";
import {
  EMPTY_EMPLOYEE_FILTERS,
  INITIAL_TIME_REQUEST_FILTERS,
  TIME_REQUEST_DATE_PRESETS,
  getTimeRequestDateRange,
  hasActiveEmployeeFilters,
  type TimeRequestDatePreset,
  type TimeRequestListFilterValue,
  type TimeRequestStatus,
} from "./timeRequestFilters";

interface Props {
  requests: TimeRequest[];
  value: TimeRequestListFilterValue;
  onChange: (value: TimeRequestListFilterValue) => void;
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

const pillBaseClass = "px-3 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer select-none";
const pillActiveClass = "border-[#253C7D] bg-[#253C7D] text-white shadow-xs";
const pillInactiveClass = "border-[#253C7D]/40 text-[#253C7D] bg-white dark:bg-slate-800 hover:bg-[#253C7D]/5";
const panelClass = "absolute right-0 top-full mt-1.5 z-50 overflow-y-auto rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl text-xs text-gray-700 dark:text-slate-200 animate-in fade-in zoom-in-95 duration-100";
const applyClass = "rounded-md bg-[#253C7D] hover:bg-[#1a2d61] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer";
const cancelClass = "rounded-md border border-gray-200 dark:border-slate-700 px-3 py-1.5 text-xs hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer";

export function TimeRequestListFilters({
  requests,
  value,
  onChange,
  branches,
  workLocations,
  divisions,
  departments,
  positions,
  employeeTypes,
  employeeLevels,
}: Props) {
  const [open, setOpen] = useState<"date" | "status" | null>(null);
  const [draftPreset, setDraftPreset] = useState<TimeRequestDatePreset>("all");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [dateError, setDateError] = useState("");
  const [draftStatuses, setDraftStatuses] = useState<TimeRequestStatus[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const statusOptions = useMemo(() => {
    const options: { value: TimeRequestStatus; label: string }[] = [
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
    ];
    if (requests.some((request) => request.status === "cancelled")) {
      options.push({ value: "cancelled", label: "Cancelled" });
    }
    return options;
  }, [requests]);

  const effectiveBranches = useMemo(() => {
    const map = new Map<string, string>();
    if (branches && branches.length > 0) {
      branches.forEach((b) => map.set(b.id, b.name));
    }
    requests.forEach((r) => {
      if (r.branches?.id && r.branches?.name) map.set(r.branches.id, r.branches.name);
      if (r.employees?.branches?.id && r.employees?.branches?.name) map.set(r.employees.branches.id, r.employees.branches.name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [branches, requests]);

  const effectiveWorkLocations = useMemo(() => {
    const map = new Map<string, WorkLocation>();
    if (workLocations && workLocations.length > 0) {
      workLocations.forEach((w) => map.set(w.id, w));
    }
    requests.forEach((r) => {
      if (r.work_locations?.id && r.work_locations?.name) {
        map.set(r.work_locations.id, {
          id: r.work_locations.id,
          name: r.work_locations.name,
          branch_id: r.branch_id || "",
          is_default: false,
        });
      }
    });
    return Array.from(map.values());
  }, [workLocations, requests]);

  const effectiveDivisions = useMemo(() => {
    const set = new Set<string>(divisions || []);
    requests.forEach((r) => {
      if (r.employees?.division) set.add(r.employees.division.trim());
    });
    return Array.from(set).filter(Boolean);
  }, [divisions, requests]);

  const effectiveDepts = useMemo(() => {
    const set = new Set<string>(departments || []);
    requests.forEach((r) => {
      if (r.employees?.department) set.add(r.employees.department.trim());
    });
    return Array.from(set).filter(Boolean);
  }, [departments, requests]);

  const effectivePositions = useMemo(() => {
    const set = new Set<string>(positions || []);
    requests.forEach((r) => {
      const pos = r.employees?.role || r.employees?.position;
      if (pos) set.add(pos.trim());
    });
    return Array.from(set).filter(Boolean);
  }, [positions, requests]);

  const effectiveTypes = useMemo(() => {
    const set = new Set<string>(employeeTypes || []);
    requests.forEach((r) => {
      const t = r.employees?.employment_type || r.employees?.contract_type;
      if (t) set.add(t.trim());
    });
    return Array.from(set).filter(Boolean);
  }, [employeeTypes, requests]);

  const effectiveLevels = useMemo(() => {
    return employeeLevels || [];
  }, [employeeLevels]);

  const allStatusesSelected = statusOptions.every((option) => draftStatuses.includes(option.value));

  const dateLabel = useMemo(() => {
    if (value.dateRange) {
      return `${formatYMDToDMY(value.dateRange.start)} - ${formatYMDToDMY(value.dateRange.end)}`;
    }
    const foundPreset = TIME_REQUEST_DATE_PRESETS.find((p) => p.id === value.datePreset);
    return foundPreset?.label || "All Date";
  }, [value.dateRange, value.datePreset]);

  const statusLabel = useMemo(() => {
    if (!value.statuses || value.statuses.length === 0) return "Status";
    if (value.statuses.length === 1) {
      const single = statusOptions.find((o) => o.value === value.statuses![0]);
      return single?.label || "Status";
    }
    return `Status (${value.statuses.length})`;
  }, [value.statuses, statusOptions]);

  const isDateActive = value.datePreset !== "all" || value.dateRange !== null;
  const isStatusActive = value.statuses !== null && value.statuses.length > 0;
  const isEmployeeActive = hasActiveEmployeeFilters(value.employee);
  const isFiltered = isDateActive || isStatusActive || isEmployeeActive;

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
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const toggleMenu = (menu: NonNullable<typeof open>) => {
    if (open === menu) {
      setOpen(null);
      return;
    }
    setDraftPreset(value.datePreset);
    setDraftStart(value.dateRange?.start || "");
    setDraftEnd(value.dateRange?.end || "");
    setDateError("");
    setDraftStatuses(value.statuses ?? statusOptions.map((option) => option.value));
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

  const handleResetAll = () => {
    onChange(INITIAL_TIME_REQUEST_FILTERS);
  };

  return (
    <div className="flex flex-wrap items-center gap-2" ref={containerRef}>
      {/* 1. Date Filter */}
      <div className="relative">
        <button
          type="button"
          title="Filter by adjustment date"
          aria-haspopup="dialog"
          aria-expanded={open === "date"}
          onClick={() => toggleMenu("date")}
          className={`${pillBaseClass} ${open === "date" || isDateActive ? pillActiveClass : pillInactiveClass}`}
        >
          <i className="ri-calendar-line text-xs" />
          <span>{dateLabel}</span>
          <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${open === "date" ? "rotate-180" : ""}`} />
        </button>

        {open === "date" && (
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Filter adjustment dates"
            className={`${panelClass} w-64 max-w-[calc(100vw-3rem)] p-2 space-y-1`}
          >
            {TIME_REQUEST_DATE_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset.id}
                aria-pressed={draftPreset === preset.id}
                onClick={() => {
                  setDraftPreset(preset.id);
                  setDateError("");
                }}
                className={`block w-full rounded-md px-3 py-1.5 text-left cursor-pointer transition-colors ${
                  draftPreset === preset.id ? "bg-[#253C7D] text-white font-medium" : "bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700"
                }`}
              >
                {preset.label}
              </button>
            ))}
            {draftPreset === "custom" && (
              <div className="space-y-2 px-1 py-2">
                <label className="block">
                  Start date
                  <input
                    type="date"
                    value={draftStart}
                    onChange={(event) => setDraftStart(event.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2"
                  />
                </label>
                <label className="block">
                  End date
                  <input
                    type="date"
                    value={draftEnd}
                    min={draftStart || undefined}
                    onChange={(event) => setDraftEnd(event.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2"
                  />
                </label>
              </div>
            )}
            {dateError && <p role="alert" className="p-1 text-rose-600 dark:text-rose-400">{dateError}</p>}
            <div className="flex gap-2 border-t border-gray-100 dark:border-slate-800 pt-2">
              <button type="button" onClick={applyDate} className={applyClass}>
                Apply
              </button>
              <button type="button" onClick={() => setOpen(null)} className={cancelClass}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Status Filter */}
      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open === "status"}
          onClick={() => toggleMenu("status")}
          className={`${pillBaseClass} ${open === "status" || isStatusActive ? pillActiveClass : pillInactiveClass}`}
        >
          <span>{statusLabel}</span>
          <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${open === "status" ? "rotate-180" : ""}`} />
        </button>

        {open === "status" && (
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Filter request statuses"
            className={`${panelClass} w-44 p-3 space-y-2`}
          >
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allStatusesSelected}
                onChange={() =>
                  setDraftStatuses(allStatusesSelected ? [] : statusOptions.map((option) => option.value))
                }
                className="w-3.5 h-3.5 rounded border-slate-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
              />
              <span className="font-semibold text-slate-800 dark:text-slate-100">All</span>
            </label>
            {statusOptions.map((option) => (
              <label key={option.value} className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftStatuses.includes(option.value)}
                  onChange={(event) =>
                    setDraftStatuses((previous) =>
                      event.target.checked
                        ? [...previous, option.value]
                        : previous.filter((status) => status !== option.value)
                    )
                  }
                  className="w-3.5 h-3.5 rounded border-slate-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
                />
                <span className="text-slate-700 dark:text-slate-200">{option.label}</span>
              </label>
            ))}
            <div className="flex gap-2 border-t border-gray-100 dark:border-slate-800 pt-2">
              <button
                type="button"
                className={applyClass}
                onClick={() => {
                  onChange({ ...value, statuses: allStatusesSelected ? null : draftStatuses });
                  setOpen(null);
                }}
              >
                Apply
              </button>
              <button type="button" className={cancelClass} onClick={() => setOpen(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Full Multi-Category Filter Flyout Menu (BU, Site, Division, Department, Position, Type, Level) */}
      <FilterFlyoutMenu
        filterBranch={value.employee?.branch || ""}
        setFilterBranch={(branch) => onChange({ ...value, employee: { ...value.employee, branch } })}
        filterWorkLocation={value.employee?.workLocation || "all"}
        setFilterWorkLocation={(workLocation) => onChange({ ...value, employee: { ...value.employee, workLocation } })}
        filterDivision={value.employee?.division || "all"}
        setFilterDivision={(division) => onChange({ ...value, employee: { ...value.employee, division } })}
        filterDepartment={value.employee?.department || "all"}
        setFilterDepartment={(department) => onChange({ ...value, employee: { ...value.employee, department } })}
        filterRole={value.employee?.role || "all"}
        setFilterRole={(role) => onChange({ ...value, employee: { ...value.employee, role } })}
        filterEmploymentType={value.employee?.employmentType || "all"}
        setFilterEmploymentType={(employmentType) => onChange({ ...value, employee: { ...value.employee, employmentType } })}
        filterEmployeeLevel={value.employee?.employeeLevel || ""}
        setFilterEmployeeLevel={(employeeLevel) => onChange({ ...value, employee: { ...value.employee, employeeLevel } })}
        branches={effectiveBranches}
        workLocations={effectiveWorkLocations}
        divisions={effectiveDivisions}
        depts={effectiveDepts}
        positions={effectivePositions}
        employeeTypes={effectiveTypes}
        employeeLevels={effectiveLevels}
      />

      {/* 4. Reset All Button */}
      {isFiltered && (
        <button
          type="button"
          onClick={handleResetAll}
          className="px-2.5 py-1 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
          title="Reset all filters"
        >
          <i className="ri-refresh-line text-xs" />
          <span>Reset</span>
        </button>
      )}
    </div>
  );
}
