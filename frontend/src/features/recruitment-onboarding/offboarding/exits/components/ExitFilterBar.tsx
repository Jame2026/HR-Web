import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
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
  exitTypeOptions = [],
}: ExitFilterBarProps) {
  const $ui = useAppUiText();
  const [showExport, setShowExport] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const hasFilters = Boolean(searchQuery || filterReasonType !== "all" || filterExitType !== "all");

  useEffect(() => {
    if (!showExport) return;
    const closeMenu = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) setShowExport(false);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, [showExport]);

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
      actions={onExportXLSX ? (
        <div className="relative" ref={exportRef}>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowExport((open) => !open)} aria-expanded={showExport} aria-controls="exit-export-menu">
            <AppIcon className="ri-download-2-line size-4" />
            {$ui("Export")}
            <i className={`ri-arrow-down-s-line text-xs transition-transform ${showExport ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
          {showExport && (
            <div id="exit-export-menu" className="absolute right-0 top-full z-50 mt-2 w-40 rounded-md border border-border bg-popover p-1 shadow-lg animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onClick={() => { setShowExport(false); onExportXLSX(); }}
                className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                <span>{$ui("Excel (.xlsx)")}</span>
              </button>
            </div>
          )}
        </div>
      ) : null}
      quickFilters={<>
        {setFilterReasonType && (
          <select aria-label={$ui("Reason Type")} value={filterReasonType} onChange={(event) => setFilterReasonType(event.target.value)} className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">{$ui("Reason Type")}</option>
            {REASON_TYPE_ORDER.map((reason) => <option key={reason} value={reason}>{REASON_TYPE_CONFIG[reason]?.label || reason}</option>)}
          </select>
        )}
        <select aria-label={$ui("Exit Type")} value={filterExitType} onChange={(event) => setFilterExitType(event.target.value)} className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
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
