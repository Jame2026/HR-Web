import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ChangeEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import type { BranchInfo } from "@/features/organization";

interface AnalyticsFiltersBarProps {
  dateFrom: string;
  dateTo: string;
  branchId: string;
  department: string;
  search: string;
  branches: BranchInfo[];
  departments: string[];
  /** A branch-scoped admin cannot widen the range, so the select is disabled. */
  branchLocked: boolean;
  onRangeChange: (from: string, to: string) => void;
  onBranchChange: (id: string) => void;
  onDepartmentChange: (department: string) => void;
  onSearchChange: (search: string) => void;
  onExportExcel: () => void;
  onExportPDF: () => void;
  exporting?: boolean;
}

const dateChipClass =
  "flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3 shadow-none";

const dateInputClass =
  "h-full w-[7.5rem] cursor-pointer bg-transparent text-xs font-medium text-foreground focus-visible:outline-none";

export const AnalyticsFiltersBar = memo(function AnalyticsFiltersBar({
  dateFrom,
  dateTo,
  branchId,
  department,
  search,
  branches,
  departments,
  branchLocked,
  onRangeChange,
  onBranchChange,
  onDepartmentChange,
  onSearchChange,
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

  return (
    <section aria-label={$ui("Attendance Analytics")} className="rounded-xl border border-border bg-card shadow-sm">
      <FilterToolbar
        className="border-b-0"
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder={$ui("Search employee by name or code...")}
        searchAriaLabel={$ui("Search employee by name or code...")}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExportExcel}
              disabled={exporting}
              className="gap-1.5"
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
              className="gap-1.5"
            >
              <i aria-hidden="true" className="ri-file-pdf-2-line text-sm text-rose-600 dark:text-rose-400" />
              {$ui("Export PDF")}
            </Button>
          </>
        }
        quickFilters={
          <>
            <label className={dateChipClass}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {$ui("From")}
              </span>
              <input
                type="date"
                aria-label={$ui("From")}
                value={dateFrom}
                max={dateTo || undefined}
                onChange={changeFrom}
                className={dateInputClass}
              />
            </label>
            <label className={dateChipClass}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {$ui("To")}
              </span>
              <input
                type="date"
                aria-label={$ui("To")}
                value={dateTo}
                min={dateFrom || undefined}
                onChange={changeTo}
                className={dateInputClass}
              />
            </label>

            <select
              aria-label={$ui("Branch")}
              value={branchId}
              disabled={branchLocked || branches.length === 0}
              onChange={(event) => onBranchChange(event.target.value)}
              className={filterSelectClassName}
            >
              <option value="">{$ui("All Branches")}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>

            <select
              aria-label={$ui("Department")}
              value={department}
              onChange={(event) => onDepartmentChange(event.target.value)}
              className={filterSelectClassName}
            >
              <option value="">{$ui("All Departments")}</option>
              {departments.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </>
        }
      />
    </section>
  );
});
