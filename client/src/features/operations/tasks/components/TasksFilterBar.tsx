import { memo, useState, useRef, useEffect } from "react";
import type { Employee, TaskViewMode, QuickTabType } from "../types";

interface TasksFilterBarProps {
  viewMode: TaskViewMode;
  setViewMode: (v: TaskViewMode) => void;
  search: string;
  setSearch: (s: string) => void;
  assigneeFilter: string;
  setAssigneeFilter: (a: string) => void;
  priorityFilter: string;
  setPriorityFilter: (p: string) => void;
  quickTab: QuickTabType;
  setQuickTab: (t: QuickTabType) => void;
  employees: Employee[];
  isManager?: boolean;
  hasSubordinates?: boolean;

  // Report specific controls
  reportDatePreset?: "all" | "today" | "week" | "month" | "custom";
  onReportDatePresetChange?: (p: "all" | "today" | "week" | "month" | "custom") => void;
  customFrom?: string;
  onCustomFromChange?: (v: string) => void;
  customTo?: string;
  onCustomToChange?: (v: string) => void;
  reportDept?: string;
  onReportDeptChange?: (d: string) => void;
  departments?: string[];
  onExportPDF?: () => void;
  onExportExcel?: () => void;
  onExportCSV?: () => void;
}

export const TasksFilterBar = memo(function TasksFilterBar({
  viewMode,
  setViewMode,
  search,
  setSearch,
  assigneeFilter,
  setAssigneeFilter,
  priorityFilter,
  setPriorityFilter,
  quickTab,
  setQuickTab,
  employees,
  isManager,
  hasSubordinates,

  reportDatePreset = "month",
  onReportDatePresetChange,
  customFrom = "",
  onCustomFromChange,
  customTo = "",
  onCustomToChange,
  reportDept = "all",
  onReportDeptChange,
  departments = [],
  onExportPDF,
  onExportExcel,
  onExportCSV,
}: TasksFilterBarProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
    }
    if (showExportMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showExportMenu]);

  return (
    <div className="space-y-2.5 mb-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {/* Left: View Mode Tabs */}
        <div className="flex items-center gap-0.5 bg-slate-100/80 p-0.5 rounded-xl border border-slate-200/80 w-fit flex-wrap">
          {[
            { mode: "board" as const, label: "Board", icon: "ri-layout-masonry-line" },
            { mode: "list" as const, label: "List", icon: "ri-list-check" },
            { mode: "calendar" as const, label: "Calendar", icon: "ri-calendar-line" },
            { mode: "report" as const, label: "Task Reports", icon: "ri-file-chart-line" },
          ].map((item) => (
            <button
              key={item.mode}
              onClick={() => setViewMode(item.mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === item.mode
                  ? "bg-white text-[#253C7D] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              }`}
            >
              <i className={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Right side controls */}
        {viewMode === "report" ? (
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Date Range Selector matching reference: Oct 1, 2026 – Oct 31, 2026 */}
            <div className="relative">
              <select
                value={reportDatePreset}
                onChange={(e) => onReportDatePresetChange?.(e.target.value as any)}
                className="appearance-none pl-8 pr-8 py-1.5 bg-white border border-slate-200/90 rounded-xl text-xs font-bold text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#253C7D] cursor-pointer shadow-2xs transition-colors"
              >
                <option value="month">Oct 1, 2026 – Oct 31, 2026</option>
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="custom">Custom Range...</option>
              </select>
              <i className="ri-calendar-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
              <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
            </div>

            {reportDatePreset === "custom" && (
              <div className="flex items-center gap-1.5 bg-white border border-slate-200/90 rounded-xl px-2 py-1 shadow-2xs">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => onCustomFromChange?.(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-700 outline-none"
                />
                <span className="text-slate-400 text-xs">&ndash;</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => onCustomToChange?.(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-700 outline-none"
                />
              </div>
            )}

            {/* Department Filter */}
            {departments && departments.length > 0 && (
              <div className="relative">
                <select
                  value={reportDept}
                  onChange={(e) => onReportDeptChange?.(e.target.value)}
                  className="appearance-none pl-7 pr-8 py-1.5 bg-white border border-slate-200/90 rounded-xl text-xs font-bold text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#253C7D] cursor-pointer shadow-2xs transition-colors"
                >
                  <option value="all">All Departments ({departments.length})</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <i className="ri-building-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
                <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
              </div>
            )}

            {/* Elegant Export Dropdown */}
            <div className="relative" ref={exportRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 shadow-2xs transition-colors cursor-pointer"
              >
                <i className="ri-download-2-line text-xs text-slate-500" />
                <span>Export</span>
                <i className="ri-arrow-down-s-line text-xs text-slate-400" />
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white border border-slate-200/90 rounded-xl shadow-lg py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportPDF?.();
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <i className="ri-file-pdf-line text-rose-500 text-sm" />
                    <span>Export as PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportExcel?.();
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <i className="ri-file-excel-line text-emerald-600 text-sm" />
                    <span>Export as Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportCSV?.();
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <i className="ri-file-text-line text-blue-500 text-sm" />
                    <span>Export as CSV</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Search & Filters for Board / List / Calendar */
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Search Box */}
            <div className="relative flex-1 sm:w-60 min-w-[190px]">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, assignee..."
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200/90 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-[#253C7D] shadow-2xs"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <i className="ri-close-circle-fill text-xs" />
                </button>
              )}
            </div>

            {/* Priority Filter */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-200/90 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-[#253C7D] cursor-pointer shadow-2xs"
            >
              <option value="all">All Priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>

            {/* Assignee Filter */}
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-200/90 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-[#253C7D] cursor-pointer shadow-2xs"
            >
              <option value="all">All Assignees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.last_name} {e.first_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Quick Filter Pills Row (Only shown on Board and List views) */}
      {viewMode !== "report" && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            onClick={() => setQuickTab("all")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              quickTab === "all"
                ? "bg-[#253C7D] text-white shadow-2xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            All Tasks
          </button>

          {isManager && (
            <button
              onClick={() => setQuickTab("team")}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                quickTab === "team"
                  ? "bg-[#253C7D] text-white shadow-2xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <i className="ri-team-line text-xs" />
              <span>My Direct Team</span>
            </button>
          )}

          <button
            onClick={() => setQuickTab("my")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              quickTab === "my"
                ? "bg-[#253C7D] text-white shadow-2xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <i className="ri-user-line text-xs" />
            <span>Assigned to Me</span>
          </button>

          <button
            onClick={() => setQuickTab("outside")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              quickTab === "outside"
                ? "bg-[#253C7D] text-white shadow-2xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <i className="ri-map-pin-2-line text-xs" />
            <span>Work Outside</span>
          </button>

          <button
            onClick={() => setQuickTab("urgent")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              quickTab === "urgent"
                ? "bg-amber-500 text-white shadow-2xs"
                : "bg-white border border-amber-200 text-amber-700 hover:bg-amber-50/50"
            }`}
          >
            <i className="ri-fire-line text-xs text-amber-500" />
            <span>High / Urgent</span>
          </button>
        </div>
      )}
    </div>
  );
});
