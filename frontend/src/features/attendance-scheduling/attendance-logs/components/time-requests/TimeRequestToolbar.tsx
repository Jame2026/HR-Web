import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo } from "react";
import type { TimeRequest, WorkLocation } from "../../types";
import { exportTimeRequestsXLSX } from "../../exports";
import { toast } from "@/components/Toast";
import { TimeRequestListFilters } from "./TimeRequestListFilters";
import type { TimeRequestListFilterValue } from "./timeRequestFilters";

interface TimeRequestToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  requests: TimeRequest[];
  sortedRequests: TimeRequest[];
  listFilters: TimeRequestListFilterValue;
  onFilterChange: (filters: TimeRequestListFilterValue) => void;
  selectedCount: number;
  onBulkDelete: () => void;
  isActioningBulkDelete: boolean;
  canDelete: boolean;
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

export const TimeRequestToolbar = memo(function TimeRequestToolbar({
  searchQuery,
  onSearchChange,
  requests,
  sortedRequests,
  listFilters,
  onFilterChange,
  selectedCount,
  onBulkDelete,
  isActioningBulkDelete,
  canDelete,
  branches,
  workLocations,
  divisions,
  departments,
  positions,
  employeeTypes,
  employeeLevels,
}: TimeRequestToolbarProps) {
  const $ui = useAppUiText();
  const handleExport = async () => {
    if (sortedRequests.length === 0) {
      return toast(appUiText("No Data"), appUiText("There are no time requests to export."), "info");
    }
    try {
      await exportTimeRequestsXLSX(sortedRequests);
      toast(appUiText("Export Complete"), appUiText("Time requests report exported to Excel."), "success");
    } catch (err: any) {
      toast(appUiText("Export Failed"), err.message || appUiText("Failed to export time requests."), "error");
    }
  };

  return (
    <div className="bg-white border border-border rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={$ui("Search...")}
            className="w-56 sm:w-64 px-3.5 py-2 bg-white border border-r-0 border-border rounded-l-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            className="px-3.5 py-2 bg-primary hover:bg-[#1a2d61] text-primary-foreground rounded-r-xl text-xs flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
            title={$ui("Search")}
          >
            <i className="ri-search-line text-sm" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="w-10 h-10 inline-flex items-center justify-center rounded-md border border-blue-500 bg-white text-blue-600 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          title={$ui("Export filtered time requests to Excel (.xlsx)")}
          aria-label={$ui("Export to Excel")}
        >
          <i className="ri-download-cloud-2-line text-lg" />
        </button>
      </div>

      <div className="flex items-center gap-2 self-start xl:self-auto flex-wrap">
        <TimeRequestListFilters
          requests={requests}
          value={listFilters}
          onChange={onFilterChange}
          branches={branches}
          workLocations={workLocations}
          divisions={divisions}
          departments={departments}
          positions={positions}
          employeeTypes={employeeTypes}
          employeeLevels={employeeLevels}
        />

        {selectedCount > 0 && canDelete && (
          <button
            type="button"
            onClick={onBulkDelete}
            disabled={isActioningBulkDelete}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <i className="ri-delete-bin-line mr-1" />
            {isActioningBulkDelete ? $ui("Deleting...") : $ui("Delete ({{value0}})", { value0: (selectedCount) })}
          </button>
        )}
      </div>
    </div>
  );
});
