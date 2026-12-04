import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ReactNode } from "react";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { ResetDateFilter, ResetFilters, ResetStatusFilter, ResetTypeFilter } from "./passwordResetTabUtils";

interface PasswordResetFiltersBarProps {
  filters: ResetFilters;
  onChange: (filters: ResetFilters) => void;
  endSlot?: ReactNode;
}

const filterSelectClassName = "flex h-9 w-[176px] min-w-[176px] shrink-0 cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-[8px] border border-input bg-card px-3 text-left text-xs text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface FilterOption {
  value: string;
  label: string;
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}) {
  const $ui = useAppUiText();
  const selectedLabel = options.find((option) => option.value === value)?.label || options[0]?.label || "";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} title={selectedLabel} className={filterSelectClassName}>
          <span className="truncate">{$ui(selectedLabel)}</span>
          <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[8px] border-border bg-white p-1 shadow-lg"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="rounded-[4px] text-xs">
              {$ui(option.label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const STATUS_OPTIONS: Array<{ value: ResetStatusFilter; label: string }> = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const TYPE_OPTIONS: Array<{ value: ResetTypeFilter; label: string }> = [
  { value: "all", label: "All Types" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
];

const DATE_OPTIONS: Array<{ value: ResetDateFilter; label: string }> = [
  { value: "all", label: "All Dates" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

const arrowGroup = (active: boolean) =>
  active ? "border-primary" : "border-input hover:border-ring/40";
const arrowLabel = (active: boolean) =>
  active ? "bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-accent";
const arrowButton = (active: boolean) =>
  active ? "text-primary-foreground hover:bg-white/10" : "text-muted-foreground hover:bg-accent hover:text-foreground";

export const PasswordResetFiltersBar = memo(function PasswordResetFiltersBar({
  filters,
  onChange,
  endSlot,
}: PasswordResetFiltersBarProps) {
  const $ui = useAppUiText();
  const dateIndex = Math.max(0, DATE_OPTIONS.findIndex((option) => option.value === filters.date));
  const dateActive = filters.date !== "all";
  const stepDate = (direction: 1 | -1) => {
    const next = (dateIndex + direction + DATE_OPTIONS.length) % DATE_OPTIONS.length;
    onChange({ ...filters, date: DATE_OPTIONS[next].value });
  };

  return (
    <FilterToolbar
      className="border-b-0"
      actionsClassName="ml-auto justify-end"
      searchValue={filters.query}
      onSearchChange={(value) => onChange({ ...filters, query: value })}
      searchPlaceholder={$ui("Search email or phone...")}
      searchAriaLabel={$ui("Search email or phone...")}
      actions={
        <>
          <FilterDropdown
            label={$ui("Status")}
            value={filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => onChange({ ...filters, status: value as ResetStatusFilter })}
          />
          <div className="relative inline-flex items-center">
            <div className={`flex h-9 items-center overflow-hidden rounded-[8px] border shadow-sm transition-colors ${arrowGroup(dateActive)}`}>
              <button
                type="button"
                onClick={() => stepDate(-1)}
                aria-label={$ui("Prev")}
                title={$ui("Prev")}
                className={`flex h-full w-8 items-center justify-center border-r transition-colors cursor-pointer ${arrowButton(dateActive)}`}
              >
                <i className="ri-arrow-left-s-line" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...filters, date: DATE_OPTIONS[dateIndex].value })}
                title={$ui(DATE_OPTIONS[dateIndex].label)}
                className={`flex h-full items-center gap-1.5 px-3 transition-colors cursor-pointer select-none text-xs font-medium ${arrowLabel(dateActive)}`}
              >
                <i className="ri-calendar-line" aria-hidden="true" />
                <span className="tabular-nums">{$ui(DATE_OPTIONS[dateIndex].label)}</span>
              </button>
              <button
                type="button"
                onClick={() => stepDate(1)}
                aria-label={$ui("Next")}
                title={$ui("Next")}
                className={`flex h-full w-8 items-center justify-center border-l transition-colors cursor-pointer ${arrowButton(dateActive)}`}
              >
                <i className="ri-arrow-right-s-line" aria-hidden="true" />
              </button>
            </div>
          </div>
          <FilterDropdown
            label={$ui("Type")}
            value={filters.type}
            options={TYPE_OPTIONS}
            onChange={(value) => onChange({ ...filters, type: value as ResetTypeFilter })}
          />
          {endSlot}
        </>
      }
    />
  );
});
