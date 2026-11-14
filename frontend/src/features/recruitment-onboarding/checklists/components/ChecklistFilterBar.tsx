import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { CATEGORY_META, PRIORITY_META } from "../constants";

interface ChecklistFilterBarProps {
  viewLayout: "category" | "list" | "urgency";
  setViewLayout: (v: "category" | "list" | "urgency") => void;
  taskSearch: string;
  setTaskSearch: (q: string) => void;
  filterCategory: string;
  setFilterCategory: (c: string) => void;
  filterPriority: string;
  setFilterPriority: (p: string) => void;
  filterStatus: "all" | "completed" | "pending" | "overdue";
  setFilterStatus: (s: "all" | "completed" | "pending" | "overdue") => void;
}

export const ChecklistFilterBar = memo(function ChecklistFilterBar({
  viewLayout,
  setViewLayout,
  taskSearch,
  setTaskSearch,
  filterCategory,
  setFilterCategory,
  filterPriority,
  setFilterPriority,
  filterStatus,
  setFilterStatus,
}: ChecklistFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 mb-6">
      {/* View Switcher & Search Bar */}
      <div className="flex items-center gap-3 flex-1">
        {/* Layout Switcher */}
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border shrink-0">
          <button
            onClick={() => setViewLayout("category")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewLayout === "category" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Stage Accordion View")}
          >
            <i className="ri-stack-line" />
            <span className="hidden sm:inline">{$ui("Stages")}</span>
          </button>
          <button
            onClick={() => setViewLayout("list")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewLayout === "list" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Flat List View")}
          >
            <i className="ri-list-check" />
            <span className="hidden sm:inline">{$ui("List")}</span>
          </button>
          <button
            onClick={() => setViewLayout("urgency")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewLayout === "urgency" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Urgency Grouping View")}
          >
            <i className="ri-fire-line" />
            <span className="hidden sm:inline">{$ui("Urgency")}</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={taskSearch}
            onChange={(e) => setTaskSearch(e.target.value)}
            placeholder={$ui("Search tasks by name, description, assignee...")}
            className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
          />
          {taskSearch && (
            <button
              onClick={() => setTaskSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <i className="ri-close-circle-fill text-xs" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Dropdowns */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Category Filter */}
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="all">{$ui("All Categories")}</option>
          {Object.entries(CATEGORY_META).map(([k, v]) => (
            <option key={k} value={k}>
              {$ui(v.label)}
            </option>
          ))}
        </select>

        {/* Priority Filter */}
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="all">{$ui("All Priorities")}</option>
          {Object.entries(PRIORITY_META).map(([k, v]) => (
            <option key={k} value={k}>
              {$ui(v.label)}{$ui("Priority")}</option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as any)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="pending">{$ui("Pending")}</option>
          <option value="completed">{$ui("Completed")}</option>
          <option value="overdue">{$ui("Overdue")}</option>
        </select>
      </div>
    </div>
  );
});
