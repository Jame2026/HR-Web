import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import { EXIT_TYPE_CONFIG, EXIT_TYPE_ORDER, REASON_TYPE_CONFIG, REASON_TYPE_ORDER } from "../constants";

interface ExitFilterBarProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  filterExitType: string;
  setFilterExitType: (value: string) => void;
  filterReasonType?: string;
  setFilterReasonType?: (value: string) => void;
  showSalary: boolean;
  onToggleSalary: () => void;
  onExportXLSX?: () => void;
  onExportPDF?: () => void;
  exitTypeOptions?: Array<{ id: string; name: string }>;
}

export const ExitFilterBar = memo(function ExitFilterBar({
  searchQuery,
  setSearchQuery,
  filterExitType,
  setFilterExitType,
  filterReasonType = "all",
  setFilterReasonType,
  showSalary,
  onToggleSalary,
  onExportXLSX,
  onExportPDF,
  exitTypeOptions = [],
}: ExitFilterBarProps) {
  const $ui = useAppUiText();
  const hasFilters = Boolean(searchQuery || filterReasonType !== "all" || filterExitType !== "all");

  const clearFilters = () => {
    setSearchQuery("");
    setFilterExitType("all");
    setFilterReasonType?.("all");
  };

  return (
    <FilterToolbar
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchAriaLabel={$ui("Search exits")}
      searchPlaceholder={$ui("Search exits...")}
      actions={onExportXLSX || onExportPDF ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="sm" aria-haspopup="menu" className="group">
              <AppIcon className="ri-download-2-line size-4" />
              {$ui("Export")}
              <i className="ri-arrow-down-s-line text-xs transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-40 rounded-md shadow-lg">
            {onExportPDF && (
              <DropdownMenuItem
                onSelect={() => onExportPDF()}
                className="px-3 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                <span>{$ui("PDF (.pdf)")}</span>
              </DropdownMenuItem>
            )}
            {onExportXLSX && (
              <DropdownMenuItem
                onSelect={() => onExportXLSX()}
                className="px-3 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                <span>{$ui("Excel (.xlsx)")}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      quickFilters={<>
        {setFilterReasonType && (
          <select aria-label={$ui("Reason Type")} value={filterReasonType} onChange={(event) => setFilterReasonType(event.target.value)} className={filterSelectClassName}>
            <option value="all">{$ui("Reason Type")}</option>
            {REASON_TYPE_ORDER.map((reason) => <option key={reason} value={reason}>{REASON_TYPE_CONFIG[reason]?.label || reason}</option>)}
          </select>
        )}
        <select aria-label={$ui("Exit Type")} value={filterExitType} onChange={(event) => setFilterExitType(event.target.value)} className={filterSelectClassName}>
          <option value="all">{$ui("Exit Type")}</option>
          {exitTypeOptions.length > 0
            ? exitTypeOptions.map((type) => <option key={type.id || type.name} value={type.name}>{type.name}</option>)
            : EXIT_TYPE_ORDER.map((type) => <option key={type} value={type}>{EXIT_TYPE_CONFIG[type]?.label || type}</option>)}
        </select>
        <Button type="button" variant="ghost" size="sm" onClick={onToggleSalary} aria-pressed={showSalary}>
          <i className={showSalary ? "ri-eye-line text-sm" : "ri-eye-off-line text-sm"} aria-hidden="true" />
          {$ui(showSalary ? "Hide Salary" : "Show Salary")}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">{$ui("Clear Filters")}</Button>}
      </>}
    />
  );
});
