import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { StatusFilter, ViewMode } from "../types";

interface FilterBarProps {
  search: string;
  setSearch: (search: string) => void;
  visibilityFilter: string;
  setVisibilityFilter: (vis: string) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (status: StatusFilter) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  onFilterChangeResetPage: () => void;
}

export const FilterBar = memo(function FilterBar({
  search,
  setSearch,
  visibilityFilter,
  setVisibilityFilter,
  statusFilter,
  setStatusFilter,
  viewMode,
  setViewMode,
  onFilterChangeResetPage,
}: FilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="relative flex-1">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            onFilterChangeResetPage();
          }}
          placeholder={$ui("Search documents by title, author, tag, or description...")}
          className="w-full pl-8 pr-7 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Visibility Filter */}
        <select
          value={visibilityFilter}
          onChange={(e) => {
            setVisibilityFilter(e.target.value);
            onFilterChangeResetPage();
          }}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary font-bold cursor-pointer"
        >
          <option value="all">{$ui("All Audiences")}</option>
          <option value="all_staff">{$ui("All Staff")}</option>
          <option value="managers">{$ui("Managers Only")}</option>
          <option value="hr_only">{$ui("HR Only")}</option>
        </select>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as StatusFilter);
            onFilterChangeResetPage();
          }}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary font-medium cursor-pointer"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="active">{$ui("Active Only")}</option>
          <option value="archived">{$ui("Archived")}</option>
        </select>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border">
          <button
            onClick={() => setViewMode("cards")}
            title={$ui("Cards Grid")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "cards" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-layout-grid-fill" />
          </button>
          <button
            onClick={() => setViewMode("table")}
            title={$ui("Table View")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "table" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-table-line" />
          </button>
        </div>
      </div>
    </div>
  );
});
