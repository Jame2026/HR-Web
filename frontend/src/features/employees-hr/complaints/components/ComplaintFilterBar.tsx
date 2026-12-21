import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import { ComplaintDateFilter } from "./ComplaintDateFilter";
import { COMPLAINT_STATUS_CONFIG, COMPLAINT_STATUS_ORDER } from "../constants";

interface ComplaintFilterBarProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  filterStatus: string;
  setFilterStatus: (v: string) => void;
  filterDateOption: string;
  setFilterDateOption: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  onExportXLSX?: () => void;
  onExportPDF?: () => void;
}

export const ComplaintFilterBar = memo(function ComplaintFilterBar({
  searchQuery,
  setSearchQuery,
  filterStatus,
  setFilterStatus,
  filterDateOption,
  setFilterDateOption,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  onExportXLSX,
  onExportPDF,
}: ComplaintFilterBarProps) {
  const $ui = useAppUiText();
  const [showExport, setShowExport] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const hasFilters = Boolean(searchQuery || filterStatus !== "all" || filterDateOption !== "all");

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
    setFilterStatus("all");
    setFilterDateOption("all");
    setStartDate("");
    setEndDate("");
  };

  return (
    <FilterToolbar
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchAriaLabel={$ui("Search...")}
      searchPlaceholder={$ui("Search...")}
      actions={onExportXLSX || onExportPDF ? (
        <div className="relative" ref={exportRef}>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowExport((open) => !open)} aria-haspopup="menu" aria-expanded={showExport} aria-controls="complaint-export-menu">
            <AppIcon className="ri-download-2-line size-4" />
            {$ui("Export")}
            <i className={`ri-arrow-down-s-line text-xs transition-transform ${showExport ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
          {showExport && (
            <div id="complaint-export-menu" className="absolute right-0 top-full z-50 mt-2 w-40 rounded-md border border-border bg-popover p-1 shadow-lg">
              {onExportPDF && (
                <button
                  type="button"
                  onClick={() => { setShowExport(false); onExportPDF(); }}
                  className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                  <span>{$ui("PDF (.pdf)")}</span>
                </button>
              )}
              {onExportXLSX && (
                <button
                  type="button"
                  onClick={() => { setShowExport(false); onExportXLSX(); }}
                  className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                  <span>{$ui("Excel (.xlsx)")}</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : null}
      quickFilters={<>
        <select aria-label={$ui("Status")} value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} className={filterSelectClassName}>
          <option value="all">{$ui("Status")}</option>
          {COMPLAINT_STATUS_ORDER.map((status) => (
            <option key={status} value={status}>{COMPLAINT_STATUS_CONFIG[status]?.label || status}</option>
          ))}
        </select>
        <ComplaintDateFilter
          filterDateOption={filterDateOption}
          setFilterDateOption={setFilterDateOption}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
        />
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">{$ui("Clear Filters")}</Button>}
      </>}
    />
  );
});
