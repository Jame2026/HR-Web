import { memo, useState, useEffect } from "react";
import type { AssetsFilterBarProps } from "./assetsFilterBarTypes";
import { AssetNavDropdown } from "../navigation/AssetNavDropdown";
import { AssetBulkActionMenu } from "./AssetBulkActionMenu";
import { AssetExportMenu } from "./AssetExportMenu";
import { AssetDateRangeFilter } from "./AssetDateRangeFilter";
import { AssetFilterDropdown } from "./AssetFilterDropdown";

export type { AssetsFilterBarProps };

export const AssetsFilterBar = memo(function AssetsFilterBar({
  assetSearch,
  setAssetSearch,
  assetTypeFilter,
  setAssetTypeFilter,
  assetStatusFilter,
  setAssetStatusFilter,
  assetConditionFilter = "all",
  setAssetConditionFilter,
  assetBranchFilter,
  setAssetBranchFilter,
  dateRangeLabel = "01/01/2026 - 31/12/2026",
  setDateRangeLabel,
  branches,
  selectedAssetIds = [],
  onSelectAll,
  onClearSelection,
  onBulkDelete,
  onExport,
  onImport,
  onSelectTab,
}: AssetsFilterBarProps) {
  const [searchInput, setSearchInput] = useState(assetSearch);

  // Synchronize local search input with prop
  useEffect(() => {
    setSearchInput(assetSearch);
  }, [assetSearch]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAssetSearch(searchInput);
  };

  return (
    <div className="space-y-2 mb-4 select-none">
      {onSelectTab && (
        <div className="flex items-center gap-3">
          <AssetNavDropdown currentTab="assets" onSelectTab={onSelectTab} />
        </div>
      )}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search Bar matching Screenshot 1 */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center rounded-sm border border-slate-300 focus-within:border-[#253C7D] bg-white overflow-hidden shadow-2xs max-w-xs w-full transition-colors h-8"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) setAssetSearch("");
            }}
            placeholder="Search..."
            className="flex-1 px-3 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setAssetSearch("");
              }}
              className="p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              title="Clear Search"
            >
              <i className="ri-close-line text-xs" />
            </button>
          )}
          <button
            type="submit"
            className="bg-[#253C7D] hover:bg-[#1E2E5D] text-white px-3 h-full flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Search"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </form>

        {/* Right Toolbar Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <AssetBulkActionMenu
            selectedAssetIds={selectedAssetIds}
            onSelectAll={onSelectAll}
            onClearSelection={onClearSelection}
            onBulkDelete={onBulkDelete}
          />

          {/* Cloud Upload / Import Button */}
          <button
            type="button"
            onClick={onImport}
            title="Import Assets (CSV / Excel)"
            className="w-7 h-7 rounded-sm border border-[#253C7D]/30 bg-white hover:bg-[#253C7D]/5 text-[#253C7D] flex items-center justify-center transition-all shadow-2xs cursor-pointer"
          >
            <i className="ri-upload-cloud-2-line text-xs" />
          </button>

          <AssetExportMenu onExport={onExport} />

          <AssetDateRangeFilter
            dateRangeLabel={dateRangeLabel}
            setDateRangeLabel={setDateRangeLabel}
          />

          <AssetFilterDropdown
            assetTypeFilter={assetTypeFilter}
            setAssetTypeFilter={setAssetTypeFilter}
            assetStatusFilter={assetStatusFilter}
            setAssetStatusFilter={setAssetStatusFilter}
            assetConditionFilter={assetConditionFilter}
            setAssetConditionFilter={setAssetConditionFilter}
            assetBranchFilter={assetBranchFilter}
            setAssetBranchFilter={setAssetBranchFilter}
            branches={branches}
          />
        </div>
      </div>
    </div>
  );
});
