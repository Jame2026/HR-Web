import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
import { FilterDropdown } from "@/shared/components/ui/filter-dropdown";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface AnalyticsFiltersBarProps {
  dateFrom: string;
  dateTo: string;
  division: string;
  department: string;
  device: string;
  search: string;
  divisions: string[];
  departments: string[];
  devices: string[];
  onRangeChange: (from: string, to: string) => void;
  onDivisionChange: (division: string) => void;
  onDepartmentChange: (department: string) => void;
  onDeviceChange: (device: string) => void;
  onSearchChange: (search: string) => void;
  onExportExcel: () => void;
  onExportPDF: () => void;
  exporting?: boolean;
}

const dateChipClass =
  "flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card pl-3 pr-1 shadow-none md:h-10";

const dateInputClass =
  "h-full w-[7.75rem] bg-transparent pr-7 text-xs font-medium text-foreground focus-visible:outline-none";

export const AnalyticsFiltersBar = memo(function AnalyticsFiltersBar({
  dateFrom,
  dateTo,
  division,
  department,
  device,
  search,
  divisions,
  departments,
  devices,
  onRangeChange,
  onDivisionChange,
  onDepartmentChange,
  onDeviceChange,
  onSearchChange,
  onExportExcel,
  onExportPDF,
  exporting = false,
}: AnalyticsFiltersBarProps) {
  const $ui = useAppUiText();

  const changeFrom = (next: string) => {
    // Keep the range ordered so the request never fails validation.
    if (next && dateTo && next > dateTo) onRangeChange(next, next);
    else onRangeChange(next, dateTo);
  };

  const changeTo = (next: string) => {
    if (next && dateFrom && next < dateFrom) onRangeChange(next, next);
    else onRangeChange(dateFrom, next);
  };

  const divisionOptions = [
    { value: "", label: $ui("All Divisions") },
    ...divisions.map((name) => ({ value: name, label: name })),
  ];

  const departmentOptions = [
    { value: "", label: $ui("All Departments") },
    ...departments.map((name) => ({ value: name, label: name })),
  ];

  const deviceOptions = [
    { value: "", label: $ui("All Devices") },
    ...devices.map((name) => ({ value: name, label: name })),
  ];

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
            <FilterDropdown
              label={$ui("All Divisions")}
              value={division}
              options={divisionOptions}
              onChange={onDivisionChange}
            />

            <FilterDropdown
              label={$ui("All Departments")}
              value={department}
              options={departmentOptions}
              onChange={onDepartmentChange}
            />

            <FilterDropdown
              label={$ui("All Devices")}
              value={device}
              options={deviceOptions}
              onChange={onDeviceChange}
            />

            <div className={dateChipClass}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {$ui("From")}
              </span>
              <DatePickerDMY
                ariaLabel={$ui("From")}
                value={dateFrom}
                max={dateTo || undefined}
                onChange={changeFrom}
                className={dateInputClass}
              />
            </div>
            <div className={dateChipClass}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {$ui("To")}
              </span>
              <DatePickerDMY
                ariaLabel={$ui("To")}
                value={dateTo}
                min={dateFrom || undefined}
                onChange={changeTo}
                className={dateInputClass}
              />
            </div>
          </>
        }
      />
    </section>
  );
});
