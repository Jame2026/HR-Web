import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  onExportCSV?: () => void;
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
  onExportCSV,
}: WarningFilterBarProps) {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { options: warningTypeOptions } = useWarningTypeOptions();
  const [showExport, setShowExport] = useState(false);

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 mb-3">
      {/* Left: Search input with Blue Search button in logo primary color #253C7D */}
      <div className="flex items-center w-full md:w-72">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder={$ui("Search...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-2 py-1.5 text-xs bg-white border border-r-0 border-input rounded-l focus:outline-none focus:border-primary text-foreground"
          />
        </div>
        <button
          type="button"
          title={$ui("Search")}
          className="px-3 py-1.5 bg-primary hover:bg-[#1E3066] text-primary-foreground border border-primary rounded-r flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-search-line text-xs" />
        </button>
      </div>

      {/* Right: Pill Filters matching Warnings ERP Screenshot */}
      <div className="flex items-center gap-1.5 flex-wrap justify-end">
        {/* Export Dropdown Pill */}
        {onExportCSV && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExport(!showExport)}
              className="px-2.5 py-1 text-xs border border-input rounded-full bg-white text-foreground hover:bg-accent flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
            >
              <i className="ri-download-2-line text-xs" />
              <span>{$ui("Export")}</span>
              <i className="ri-arrow-down-s-line text-[10px] text-muted-foreground" />
            </button>
            {showExport && (
              <div className="absolute right-0 top-7 w-36 bg-white border border-border rounded shadow-lg py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowExport(false);
                    onExportCSV();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer"
                >
                  <i className="ri-file-text-line text-primary text-sm" />
                  <span>{$ui("CSV (.csv)")}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Warning Type Dropdown from Database */}
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-1 text-xs border border-input rounded-full bg-white text-foreground hover:bg-accent cursor-pointer focus:outline-none focus:border-primary shadow-2xs"
        >
          <option value="">{$ui("Warning Type")}</option>
          {warningTypeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        {/* Date Filter Pill with Presets + Custom Date Range */}
        <DisciplinaryDateFilter
          filterDateOption={filterDateOption}
          setFilterDateOption={setFilterDateOption}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
        />

        {/* Status Dropdown Pill */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-1 text-xs border border-input rounded-full bg-white text-foreground hover:bg-accent cursor-pointer focus:outline-none focus:border-primary shadow-2xs"
        >
          <option value="">{$ui("Status")}</option>
          <option value="Recorded">{$ui("Recorded")}</option>
          <option value="open">{$ui("Open")}</option>
          <option value="resolved">{$ui("Resolved")}</option>
        </select>

        {/* Settings Icon Button */}
        <button
          type="button"
          title={$ui("Warning Settings")}
          onClick={() => navigate("/disciplinary/settings")}
          className="w-7 h-7 rounded-full border border-input bg-white text-foreground hover:bg-accent flex items-center justify-center cursor-pointer shadow-2xs transition-colors"
        >
          <i className="ri-settings-3-line text-xs" />
        </button>
      </div>
    </div>
  );
});
