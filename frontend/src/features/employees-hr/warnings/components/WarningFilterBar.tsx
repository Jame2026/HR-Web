import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import { DisciplinaryDateFilter } from "./DisciplinaryDateFilter";
import { useWarningTypeOptions } from "../hooks/useWarningTypeOptions";

interface WarningFilterBarProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  filterType: string;
  setFilterType: (v: string) => void;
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

export const WarningFilterBar = memo(function WarningFilterBar({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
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
}: WarningFilterBarProps) {
  const $ui = useAppUiText();
  const { options: warningTypeOptions } = useWarningTypeOptions();
  const hasFilters = Boolean(searchQuery || filterType || filterStatus || filterDateOption !== "all");

  const clearFilters = () => {
    setSearchQuery("");
    setFilterType("");
    setFilterStatus("");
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
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="sm" aria-haspopup="menu" className="group">
              <AppIcon className="ri-download-2-line size-4" />
              {$ui("Export")}
              <i className="ri-arrow-down-s-line text-xs transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={6} className="w-40 rounded-md shadow-lg">
            {onExportPDF && (
              <DropdownMenuItem onSelect={onExportPDF} className="cursor-pointer gap-2 text-xs">
                <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                <span>{$ui("PDF (.pdf)")}</span>
              </DropdownMenuItem>
            )}
            {onExportXLSX && (
              <DropdownMenuItem onSelect={onExportXLSX} className="cursor-pointer gap-2 text-xs">
                <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                <span>{$ui("Excel (.xlsx)")}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      quickFilters={<>
        <select aria-label={$ui("Warning Type")} value={filterType} onChange={(event) => setFilterType(event.target.value)} className={filterSelectClassName}>
          <option value="">{$ui("Warning Type")}</option>
          {warningTypeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <select aria-label={$ui("Status")} value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} className={filterSelectClassName}>
          <option value="">{$ui("Status")}</option>
          <option value="Recorded">{$ui("Recorded")}</option>
          <option value="open">{$ui("Open")}</option>
          <option value="resolved">{$ui("Resolved")}</option>
        </select>
        <DisciplinaryDateFilter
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
