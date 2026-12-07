import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect } from "react";
import type { MissionDateRange } from "../types";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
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
  /** Omit to hide the Sync button; not every list has a manual refresh. */
  onRefresh?: () => void;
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
  const quickRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDropdown = (key: "type" | "filter" | "status" | "date") => {
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  const filterCount = [selectedType, selectedFilter !== "all", selectedStatus !== "all", Boolean(dateRange.start || dateRange.end)]
    .filter(Boolean).length;

  const clearFilters = () => {
    onTypeChange("");
    onFilterChange("all");
    onStatusChange("all");
    onDateRangeChange("all", undefined, undefined, "All Time");
  };

  return (
    <FilterToolbar
      className="rounded-xl border border-border bg-white p-3 shadow-2xs"
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={$ui("Search...")}
      searchAriaLabel={$ui("Search...")}
      actions={<>
        <Button type="button" variant="outline" size="sm" onClick={onExportExcel} title={$ui("Export to Excel")}>
          <AppIcon className="ri-download-2-line size-4" />
          {$ui("Export")}
        </Button>
        {onRefresh && (
          <Button type="button" variant="outline" size="sm" onClick={onRefresh} title={$ui("Sync / Refresh")}>
            <AppIcon className="ri-refresh-line size-4" />
            {$ui("Sync")}
          </Button>
        )}
        {filterCount > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
            {$ui("Clear Filters")}
          </Button>
        )}
      </>}
      quickFilters={<div ref={quickRef} className="flex flex-wrap items-center gap-2">
        <MissionStatusDropdown
          isOpen={openDropdown === "status"}
          onToggle={() => toggleDropdown("status")}
          selectedStatus={selectedStatus}
          onSelect={(s) => {
            onStatusChange(s);
            setOpenDropdown(null);
          }}
        />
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
        <MissionScopeDropdown
          isOpen={openDropdown === "filter"}
          onToggle={() => toggleDropdown("filter")}
          selectedFilter={selectedFilter}
          onSelect={(f) => {
            onFilterChange(f);
            setOpenDropdown(null);
          }}
        />
        <MissionDateRangeDropdown
          isOpen={openDropdown === "date"}
          onToggle={() => toggleDropdown("date")}
          dateRange={dateRange}
          onSelectPreset={(preset, s, e, l) => {
            onDateRangeChange(preset, s, e, l);
            setOpenDropdown(null);
          }}
        />
      </div>}
    />
  );
};
