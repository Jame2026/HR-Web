import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Calendar, ChevronDown, Search, type LucideIcon } from "lucide-react";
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
}

interface FilterDropdownProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  icon?: LucideIcon;
  onChange: (value: string) => void;
}

const STATUS_OPTIONS: { value: ResetStatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const TYPE_OPTIONS: { value: ResetTypeFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
];

const DATE_OPTIONS: { value: ResetDateFilter; label: string }[] = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

function FilterDropdown({ label, value, options, icon: Icon, onChange }: Readonly<FilterDropdownProps>) {
  const $ui = useAppUiText();
  const selected = options.find((option) => option.value === value) ?? options[0];

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-44"
        >
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />}
          <span className="min-w-0 flex-1 truncate text-left">{$ui(selected.label)}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[var(--radix-dropdown-menu-trigger-width)] rounded-[8px] p-1">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="h-9 rounded-[6px] text-sm">
              {$ui(option.label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const PasswordResetFiltersBar = memo(function PasswordResetFiltersBar({
  filters,
  onChange,
}: PasswordResetFiltersBarProps) {
  const $ui = useAppUiText();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-sm sm:flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder={$ui("Search email or phone")}
          aria-label={$ui("Search email or phone")}
          className="h-10 w-full rounded-[8px] border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <FilterDropdown
          label={$ui("Status")}
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) => onChange({ ...filters, status: value as ResetStatusFilter })}
        />
        <FilterDropdown
          label={$ui("Date")}
          icon={Calendar}
          value={filters.date}
          options={DATE_OPTIONS}
          onChange={(value) => onChange({ ...filters, date: value as ResetDateFilter })}
        />
        <FilterDropdown
          label={$ui("Type")}
          value={filters.type}
          options={TYPE_OPTIONS}
          onChange={(value) => onChange({ ...filters, type: value as ResetTypeFilter })}
        />
      </div>
    </div>
  );
});
