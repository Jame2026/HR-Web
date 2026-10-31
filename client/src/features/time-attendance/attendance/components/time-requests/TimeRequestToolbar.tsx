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
  const handleExport = async () => {
    if (sortedRequests.length === 0) {
      return toast("No Data", "There are no time requests to export.", "info");
    }
    try {
      await exportTimeRequestsXLSX(sortedRequests);
      toast("Export Complete", "Time requests report exported to Excel.", "success");
    } catch (err: any) {
      toast("Export Failed", err.message || "Failed to export time requests.", "error");
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="w-56 sm:w-64 px-3.5 py-2 bg-white dark:bg-slate-800 border border-r-0 border-gray-200 dark:border-slate-700 rounded-l-xl text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#253C7D]"
          />
          <button
            type="button"
            className="px-3.5 py-2 bg-[#253C7D] hover:bg-[#1a2d61] text-white rounded-r-xl text-xs flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
            title="Search"
          >
            <i className="ri-search-line text-sm" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="w-10 h-10 inline-flex items-center justify-center rounded-md border border-blue-500 bg-white text-blue-600 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          title="Export filtered time requests to Excel (.xlsx)"
          aria-label="Export to Excel"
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
            {isActioningBulkDelete ? "Deleting..." : `Delete (${selectedCount})`}
          </button>
        )}
      </div>
    </div>
  );
});
