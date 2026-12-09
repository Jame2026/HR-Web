import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";
import { Input } from "./input";

export const filterSelectClassName = "h-9 max-w-full cursor-pointer rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0";

interface FilterToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  searchAriaLabel?: string;
  actions: ReactNode;
  actionsClassName?: string;
  quickFilters?: ReactNode;
  advancedFilters?: ReactNode;
  advancedOpen?: boolean;
  advancedId?: string;
  className?: string;
}

export function FilterToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel = searchPlaceholder,
  actions,
  actionsClassName,
  quickFilters,
  advancedFilters,
  advancedOpen = false,
  advancedId,
  className,
}: FilterToolbarProps) {
  return (
    <div data-ui="filter-toolbar" className={cn("space-y-4 border-b border-border p-4 sm:p-5", className)}>
      <div data-ui="filter-toolbar-primary" className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <AppIcon aria-hidden="true" className="ri-search-line pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label={searchAriaLabel}
            placeholder={searchPlaceholder}
            className="bg-muted/30 pl-9 shadow-none"
          />
        </div>
        <div className={cn("flex flex-wrap items-center gap-2", actionsClassName)}>{actions}</div>
      </div>

      {quickFilters && <div data-ui="filter-toolbar-quick" className="flex flex-wrap items-center gap-2 text-xs">{quickFilters}</div>}

      {advancedOpen && advancedFilters && (
        <div id={advancedId} data-ui="filter-toolbar-advanced" data-motion="panel" className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {advancedFilters}
        </div>
      )}
    </div>
  );
}
