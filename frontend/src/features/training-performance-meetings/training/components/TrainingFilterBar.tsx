import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { TrainingTab } from "../types";

interface TrainingFilterBarProps {
  activeTab: TrainingTab;
  categories: string[];
  filterCategory: string;
  setFilterCategory: (cat: string) => void;
  filterStatus: string;
  setFilterStatus: (st: string) => void;
  filterMonth?: string;
  setFilterMonth?: (m: string) => void;
  availableMonths?: { value: string; label: string }[];
  filterScope?: "all" | "admin" | "branch";
  setFilterScope?: (s: "all" | "admin" | "branch") => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

export const TrainingFilterBar = memo(function TrainingFilterBar({
  activeTab,
  categories,
  filterCategory,
  setFilterCategory,
  filterStatus,
  setFilterStatus,
  filterMonth = "",
  setFilterMonth,
  availableMonths = [],
  filterScope = "all",
  setFilterScope,
  searchQuery,
  setSearchQuery,
}: TrainingFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
      {/* Search Input */}
      <div className="relative flex-1 max-w-sm">
        <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            activeTab === "courses"
              ? $ui("Search courses by title...")
              : $ui("Search learners or course title...")
          }
          className="w-full pl-9 pr-8 py-2 bg-white border border-border rounded-xl text-xs focus:outline-none focus:border-primary transition-colors"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Month Filter */}
        {setFilterMonth && availableMonths.length > 0 && (
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="px-3 py-2 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="">{$ui("📅 All Months")}</option>
            {availableMonths.map((m) => (
              <option key={m.value} value={m.value}>
                📅 {$ui(m.label)}
              </option>
            ))}
          </select>
        )}

        {activeTab === "courses" && setFilterScope && (
          <select
            value={filterScope}
            onChange={(e) => setFilterScope(e.target.value as "all" | "admin" | "branch")}
            className="px-3 py-2 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">{$ui("🌐 All Scopes")}</option>
            <option value="admin">{$ui("🌐 Company-Wide (Admin)")}</option>
            <option value="branch">{$ui("🏢 Branch Only")}</option>
          </select>
        )}

        {activeTab === "courses" && (
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="">{$ui("All Categories")}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        )}

        {activeTab === "enrollments" && (
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
          >
            <option value="">{$ui("All Statuses")}</option>
            <option value="enrolled">{$ui("Enrolled")}</option>
            <option value="in_progress">{$ui("In Progress")}</option>
            <option value="completed">{$ui("Completed")}</option>
            <option value="failed">{$ui("Failed")}</option>
            <option value="dropped">{$ui("Dropped")}</option>
          </select>
        )}
      </div>
    </div>
  );
});
