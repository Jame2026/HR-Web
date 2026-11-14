import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitPlan } from "../types";

interface EnrollmentFilterBarProps {
  plans: BenefitPlan[];
  departments: string[];
  enrollSearchQuery: string;
  setEnrollSearchQuery: (q: string) => void;
  enrollPlanFilter: string;
  setEnrollPlanFilter: (p: string) => void;
  enrollStatusFilter: string;
  setEnrollStatusFilter: (s: string) => void;
  enrollDeptFilter: string;
  setEnrollDeptFilter: (d: string) => void;
}

export const EnrollmentFilterBar = memo(function EnrollmentFilterBar({
  plans,
  departments,
  enrollSearchQuery,
  setEnrollSearchQuery,
  enrollPlanFilter,
  setEnrollPlanFilter,
  enrollStatusFilter,
  setEnrollStatusFilter,
  enrollDeptFilter,
  setEnrollDeptFilter,
}: EnrollmentFilterBarProps) {
  const $ui = useAppUiText();
  const isFiltered =
    enrollSearchQuery ||
    enrollPlanFilter !== "all" ||
    enrollStatusFilter !== "all" ||
    enrollDeptFilter !== "all";

  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
      <div className="relative w-full sm:w-64">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
        <input
          type="text"
          value={enrollSearchQuery}
          onChange={(e) => setEnrollSearchQuery(e.target.value)}
          placeholder={$ui("Search staff, role, plan...")}
          className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
        />
        {enrollSearchQuery && (
          <button
            type="button"
            onClick={() => setEnrollSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={enrollPlanFilter}
          onChange={(e) => setEnrollPlanFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-bold max-w-[150px] truncate"
        >
          <option value="all">{$ui("All Benefit Plans")}</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        <select
          value={enrollStatusFilter}
          onChange={(e) => setEnrollStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-medium"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="enrolled">{$ui("Enrolled Active")}</option>
          <option value="opted_out">{$ui("Opted Out")}</option>
        </select>

        <select
          value={enrollDeptFilter}
          onChange={(e) => setEnrollDeptFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer max-w-[130px] truncate font-medium"
        >
          {departments.map((d) => (
            <option key={d} value={d === "All Departments" ? "all" : d}>{d}</option>
          ))}
        </select>

        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setEnrollSearchQuery("");
              setEnrollPlanFilter("all");
              setEnrollStatusFilter("all");
              setEnrollDeptFilter("all");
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
