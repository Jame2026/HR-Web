import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { PLAN_TYPE_CONFIG } from "../constants";

interface PlanFilterBarProps {
  planSearchQuery: string;
  setPlanSearchQuery: (q: string) => void;
  planTypeFilter: string;
  setPlanTypeFilter: (t: string) => void;
  planStatusFilter: string;
  setPlanStatusFilter: (s: string) => void;
}

export const PlanFilterBar = memo(function PlanFilterBar({
  planSearchQuery,
  setPlanSearchQuery,
  planTypeFilter,
  setPlanTypeFilter,
  planStatusFilter,
  setPlanStatusFilter,
}: PlanFilterBarProps) {
  const $ui = useAppUiText();
  const isFiltered = planSearchQuery || planTypeFilter !== "all" || planStatusFilter !== "all";

  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="relative w-full sm:w-64">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
        <input
          type="text"
          value={planSearchQuery}
          onChange={(e) => setPlanSearchQuery(e.target.value)}
          placeholder={$ui("Search plan name, provider...")}
          className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
        />
        {planSearchQuery && (
          <button
            type="button"
            onClick={() => setPlanSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={planTypeFilter}
          onChange={(e) => setPlanTypeFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-bold"
        >
          <option value="all">{$ui("All Benefit Types")}</option>
          {Object.keys(PLAN_TYPE_CONFIG).map((t) => (
            <option key={t} value={t}>
              {$ui(PLAN_TYPE_CONFIG[t].label)}
            </option>
          ))}
        </select>

        <select
          value={planStatusFilter}
          onChange={(e) => setPlanStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-medium"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="active">{$ui("Active Plans")}</option>
          <option value="inactive">{$ui("Inactive")}</option>
        </select>

        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setPlanSearchQuery("");
              setPlanTypeFilter("all");
              setPlanStatusFilter("all");
            }}
            title={$ui("Reset Filters")}
            className="px-2 py-1.5 text-xs text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
          >
            <i className="ri-refresh-line text-sm" />
          </button>
        )}
      </div>
    </div>
  );
});
