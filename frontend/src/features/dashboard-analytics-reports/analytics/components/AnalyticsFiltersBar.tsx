import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ChangeEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import type { BranchInfo } from "@/features/organization";

interface AnalyticsFiltersBarProps {
  dateFrom: string;
  dateTo: string;
  branchId: string;
  department: string;
  branches: BranchInfo[];
  departments: string[];
  /** A branch-scoped admin cannot widen the range, so the select is disabled. */
  branchLocked: boolean;
  onRangeChange: (from: string, to: string) => void;
  onBranchChange: (id: string) => void;
  onDepartmentChange: (department: string) => void;
  onExportExcel: () => void;
  onExportPDF: () => void;
  exporting?: boolean;
}

export const AnalyticsFiltersBar = memo(function AnalyticsFiltersBar({
  dateFrom,
  dateTo,
  branchId,
  department,
  branches,
  departments,
  branchLocked,
  onRangeChange,
  onBranchChange,
  onDepartmentChange,
  onExportExcel,
  onExportPDF,
  exporting = false,
}: AnalyticsFiltersBarProps) {
  const $ui = useAppUiText();

  const changeFrom = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    // Keep the range ordered so the request never fails validation.
    if (next && dateTo && next > dateTo) onRangeChange(next, next);
    else onRangeChange(next, dateTo);
  };

  const changeTo = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (next && dateFrom && next < dateFrom) onRangeChange(next, next);
    else onRangeChange(dateFrom, next);
  };

  const selectClass =
    "h-9 w-full cursor-pointer appearance-none rounded-lg border border-border bg-card pl-3 pr-8 text-xs font-medium text-foreground shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-2xs sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Date range */}
          <div className="min-w-0">
            <label htmlFor="analytics-from" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {$ui("From")}
            </label>
            <input
              id="analytics-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={changeFrom}
              className="h-9 w-full rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="analytics-to" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {$ui("To")}
            </label>
            <input
              id="analytics-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={changeTo}
              className="h-9 w-full rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {/* Branch */}
          <div className="min-w-0">
            <label htmlFor="analytics-branch" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {$ui("Branch")}
            </label>
            <div className="relative">
              <select
                id="analytics-branch"
                value={branchId}
                disabled={branchLocked || branches.length === 0}
                onChange={(event) => onBranchChange(event.target.value)}
                className={selectClass}
              >
                <option value="">{$ui("All Branches")}</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
              <i aria-hidden="true" className="ri-arrow-down-s-line pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" />
            </div>
          </div>

          {/* Department */}
          <div className="min-w-0">
            <label htmlFor="analytics-department" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {$ui("Department")}
            </label>
            <div className="relative">
              <select
                id="analytics-department"
                value={department}
                onChange={(event) => onDepartmentChange(event.target.value)}
                className={selectClass}
              >
                <option value="">{$ui("All Departments")}</option>
                {departments.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <i aria-hidden="true" className="ri-arrow-down-s-line pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportExcel}
            disabled={exporting}
            className="h-9 gap-1.5 px-3 text-xs"
          >
            <i aria-hidden="true" className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400" />
            {$ui("Export Excel")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportPDF}
            disabled={exporting}
            className="h-9 gap-1.5 px-3 text-xs"
          >
            <i aria-hidden="true" className="ri-file-pdf-2-line text-sm text-rose-600 dark:text-rose-400" />
            {$ui("Export PDF")}
          </Button>
        </div>
      </div>
    </div>
  );
});
