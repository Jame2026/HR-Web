import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect } from "react";
import type { MissionDateRange } from "../types";
import { MissionTypeDropdown } from "./filters/MissionTypeDropdown";
import { MissionScopeDropdown } from "./filters/MissionScopeDropdown";
import { MissionStatusDropdown } from "./filters/MissionStatusDropdown";
import { MissionDateRangeDropdown } from "./filters/MissionDateRangeDropdown";

export interface MissionsFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedType: string;
  onTypeChange: (val: string) => void;
  missionTypes: string[];
  selectedFilter: string;
  onFilterChange: (val: string) => void;
  selectedStatus: string;
  onStatusChange: (val: string) => void;
  dateRange: MissionDateRange;
  onDateRangeChange: (preset: string, start?: string, end?: string, label?: string) => void;
  onExportExcel: () => void;
  onRefresh: () => void;
}

export const MissionsFilterBar: React.FC<MissionsFilterBarProps> = ({
  search,
  onSearchChange,
  selectedType,
  onTypeChange,
  missionTypes,
  selectedFilter,
  onFilterChange,
  selectedStatus,
  onStatusChange,
  dateRange,
  onDateRangeChange,
  onExportExcel,
  onRefresh,
}) => {
  const $ui = useAppUiText();
  const [openDropdown, setOpenDropdown] = useState<"type" | "filter" | "status" | "date" | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDropdown = (key: "type" | "filter" | "status" | "date") => {
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  return (
    <div
      ref={barRef}
      className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs bg-white p-2.5 rounded-xl border border-border shadow-2xs"
    >
      {/* Search Input with square blue button */}
      <div className="flex items-center max-w-sm w-full">
        <input
          type="text"
          placeholder={$ui("Search...")}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="flex-1 min-w-0 px-3.5 py-1.5 border border-r-0 border-input rounded-l-md text-xs bg-white text-foreground focus:outline-none focus:border-sky-500 shadow-2xs"
        />
        <button
          type="button"
          onClick={onRefresh}
          className="px-3 py-1.5 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-r-md cursor-pointer transition-colors flex items-center justify-center border border-[#1e3a8a]"
          title={$ui("Search")}
        >
          <i className="ri-search-line text-xs" />
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Sync Button */}
        <button
          type="button"
          onClick={onRefresh}
          className="w-8 h-8 rounded-md border border-input bg-white text-foreground hover:bg-accent flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
          title={$ui("Sync / Refresh")}
        >
          <i className="ri-upload-cloud-2-line text-sm text-[#0284c7]" />
        </button>

        {/* Export Excel/CSV Button */}
        <button
          type="button"
          onClick={onExportExcel}
          className="w-8 h-8 rounded-md border border-input bg-white text-foreground hover:bg-accent flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
          title={$ui("Export to Excel")}
        >
          <i className="ri-download-cloud-2-line text-sm text-[#0284c7]" />
        </button>

        {/* Mission Type Dropdown */}
        <MissionTypeDropdown
          isOpen={openDropdown === "type"}
          onToggle={() => toggleDropdown("type")}
          selectedType={selectedType}
          onSelect={(t) => {
            onTypeChange(t);
            setOpenDropdown(null);
          }}
          missionTypes={missionTypes}
        />

        {/* Filter / Scope Dropdown */}
        <MissionScopeDropdown
          isOpen={openDropdown === "filter"}
          onToggle={() => toggleDropdown("filter")}
          selectedFilter={selectedFilter}
          onSelect={(f) => {
            onFilterChange(f);
            setOpenDropdown(null);
          }}
        />

        {/* Status Dropdown */}
        <MissionStatusDropdown
          isOpen={openDropdown === "status"}
          onToggle={() => toggleDropdown("status")}
          selectedStatus={selectedStatus}
          onSelect={(s) => {
            onStatusChange(s);
            setOpenDropdown(null);
          }}
        />

        {/* Date Range Dropdown */}
        <MissionDateRangeDropdown
          isOpen={openDropdown === "date"}
          onToggle={() => toggleDropdown("date")}
          dateRange={dateRange}
          onSelectPreset={(preset, s, e, l) => {
            onDateRangeChange(preset, s, e, l);
            setOpenDropdown(null);
          }}
        />
      </div>
    </div>
  );
};
