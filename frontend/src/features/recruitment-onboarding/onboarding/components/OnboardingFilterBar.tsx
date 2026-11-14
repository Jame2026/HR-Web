import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { STAGES, SORT_OPTIONS } from "../constants";

interface OnboardingFilterBarProps {
  viewMode: "cards" | "kanban" | "table";
  setViewMode: (mode: "cards" | "kanban" | "table") => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  stageFilter: string;
  setStageFilter: (s: string) => void;
  branchFilter?: string;
  setBranchFilter?: (b: string) => void;
  availableBranches?: { id: string; name: string }[];
  sortBy: "newest" | "name" | "progress" | "days";
  setSortBy: (s: "newest" | "name" | "progress" | "days") => void;
}

export const OnboardingFilterBar = memo(function OnboardingFilterBar({
  viewMode,
  setViewMode,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  stageFilter,
  setStageFilter,
  branchFilter = "all",
  setBranchFilter,
  availableBranches = [],
  sortBy,
  setSortBy,
}: OnboardingFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 mb-6">
      {/* View Switcher & Search Bar */}
      <div className="flex items-center gap-3 flex-1">
        {/* View Mode Buttons */}
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border shrink-0">
          <button
            onClick={() => setViewMode("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === "cards" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Card View")}
          >
            <i className="ri-layout-grid-line" />
            <span className="hidden sm:inline">{$ui("Cards")}</span>
          </button>
          <button
            onClick={() => setViewMode("kanban")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === "kanban" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Stage Board View")}
          >
            <i className="ri-layout-column-line" />
            <span className="hidden sm:inline">{$ui("Board")}</span>
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === "table" ? "bg-white text-primary shadow-xs" : "text-foreground"
            }`}
            title={$ui("Table View")}
          >
            <i className="ri-table-line" />
            <span className="hidden sm:inline">{$ui("Table")}</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search new hires by name, role, department, branch...")}
            className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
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
      </div>

      {/* Filter Dropdowns */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Branch Filter (shown when multiple branches exist) */}
        {availableBranches.length > 1 && setBranchFilter && (
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-blue-50/80 border border-blue-200 rounded-xl text-xs text-primary font-bold focus:outline-none focus:border-primary cursor-pointer"
            title={$ui("Filter by branch / BU")}
          >
            <option value="all">{$ui("All Branches (")}{availableBranches.length})</option>
            {availableBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="pending">{$ui("Pending Approval")}</option>
          <option value="approved">{$ui("In Progress")}</option>
          <option value="completed">{$ui("Completed")}</option>
        </select>

        {/* Stage Filter */}
        {viewMode !== "kanban" && (
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">{$ui("All Stages")}</option>
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {$ui(s.label)}
              </option>
            ))}
          </select>
        )}

        {/* Sort Selector */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "newest" | "name" | "progress" | "days")}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary cursor-pointer"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {$ui(opt.label)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
});
