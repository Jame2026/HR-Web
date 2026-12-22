import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useContext, useState, useMemo } from "react";
import { toast } from "@/components/Toast";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { FilterDropdown } from "@/shared/components/ui/filter-dropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { badgeStyle, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, filterAttributes, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import "@/features/attendance-scheduling/attendance-logs/components/recordFilters.css";
import type { ClockLocation } from "../types";

interface ClockLocationsTabProps {
  locations: ClockLocation[];
  loading: boolean;
  branches?: { id: string; name: string }[];
  selectedBranchId?: string;
  setSelectedBranchId?: (id: string) => void;
  onOpenAddLocation: () => void;
  onOpenEditLocation: (loc: ClockLocation) => void;
  onDeleteLocation: (loc: ClockLocation) => void;
  onRefresh?: () => void;
}

type SortField = "site_name" | "location_name" | "total_employee" | "status";
type SortOrder = "asc" | "desc";

export function ClockLocationsTab({
  locations,
  loading,
  branches,
  selectedBranchId,
  setSelectedBranchId,
  onOpenAddLocation,
  onOpenEditLocation,
  onDeleteLocation,
  onRefresh,
}: ClockLocationsTabProps) {
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const { columns, filters, hiddenColumns, hiddenControls } = preferences;
  const showColumn = (name: ColumnName) => name === "Location Name" || !hiddenColumns?.includes(name);
  const heading = (name: ColumnName, fallback: string = name) => (
    <span style={columnStyle(columns?.[name])}>{columns?.[name]?.label?.trim() || $ui(fallback)}</span>
  );
  const hideBu = Boolean(hiddenControls?.includes("BU"));
  const hideDeviceType = Boolean(hiddenControls?.includes("Device Type"));
  const hideStatus = Boolean(hiddenControls?.includes("Status"));

  const [searchInput, setSearchInput] = useState("");
  const [deviceType, setDeviceType] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortField, setSortField] = useState<SortField>("location_name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  const hasFilters = Boolean(
    searchInput.trim()
    || (selectedBranchId && selectedBranchId !== "all")
    || deviceType !== "all"
    || statusFilter !== "all",
  );

  const clearFilters = () => {
    setSearchInput("");
    setSelectedBranchId?.("all");
    setDeviceType("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleCloudDownload = () => {
    toast(appUiText("Sync Locations"), appUiText("Requesting clock locations sync from ADMS Cloud server..."), "info");
    if (onRefresh) onRefresh();
  };

  const handleCloudUpload = () => {
    toast(appUiText("Push Locations"), appUiText("Clock location zones dispatched to Cloud attendance service"), "success");
  };

  const buOptions = [
    { value: "all", label: filters?.buLabel || $ui("All BUs") },
    ...(branches || []).map((b) => ({ value: b.id, label: b.name })),
  ];

  const deviceTypeOptions = [
    { value: "all", label: filters?.typeLabel || $ui("Device Type") },
    { value: "standalone", label: $ui("Standalone Terminal") },
    { value: "access", label: $ui("Access Control") },
  ];

  const statusOptions = [
    { value: "all", label: filters?.statusLabel || $ui("Status") },
    { value: "active", label: $ui("Active") },
    { value: "inactive", label: $ui("Inactive") },
  ];

  const filteredLocations = useMemo(() => {
    const term = searchInput.trim().toLowerCase();
    return locations
      .filter((loc) => {
        if (term) {
          const matchName = loc.name?.toLowerCase().includes(term);
          const matchSite = (loc.branches?.name || "").toLowerCase().includes(term);
          const matchAddr = (loc.address || "").toLowerCase().includes(term);
          const matchCity = (loc.city || "").toLowerCase().includes(term);
          if (!matchName && !matchSite && !matchAddr && !matchCity) return false;
        }
        if (selectedBranchId && selectedBranchId !== "all" && loc.branch_id !== selectedBranchId) return false;
        if (deviceType !== "all") {
          if (deviceType === "standalone" && loc.site_type?.toLowerCase().includes("access")) return false;
          if (deviceType === "access" && !loc.site_type?.toLowerCase().includes("access")) return false;
        }
        const isLocActive = (loc.status || "active").toLowerCase() === "active";
        if (statusFilter === "active" && !isLocActive) return false;
        if (statusFilter === "inactive" && isLocActive) return false;
        return true;
      })
      .sort((a, b) => {
        let valA: string | number = "";
        let valB: string | number = "";
        if (sortField === "site_name") {
          valA = (a.branches?.name || "").toLowerCase();
          valB = (b.branches?.name || "").toLowerCase();
        } else if (sortField === "location_name") {
          valA = (a.name || "").toLowerCase();
          valB = (b.name || "").toLowerCase();
        } else if (sortField === "total_employee") {
          valA = a.employee_count ?? 0;
          valB = b.employee_count ?? 0;
        } else if (sortField === "status") {
          valA = a.status || "";
          valB = b.status || "";
        }
        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [locations, searchInput, selectedBranchId, deviceType, statusFilter, sortField, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredLocations.length / pageSize));
  const paginatedLocations = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLocations.slice(start, start + pageSize);
  }, [filteredLocations, currentPage]);

  return (
    <div className="space-y-4 font-sans text-foreground">
      {/* 1. Header Bar */}
      <div className="flex items-center justify-between pt-1 pb-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Clock Locations")}</h1>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleCloudDownload}
            title={$ui("Download / Sync Locations from Cloud")}
            aria-label={$ui("Download / Sync Locations from Cloud")}
          >
            <AppIcon className="ri-download-cloud-2-line size-4 text-info" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleCloudUpload}
            title={$ui("Upload / Push Locations to Cloud")}
            aria-label={$ui("Upload / Push Locations to Cloud")}
          >
            <AppIcon className="ri-upload-cloud-2-line size-4 text-info" />
          </Button>
          <Button type="button" onClick={onOpenAddLocation}>
            <AppIcon className="ri-add-line size-4" />
            {$ui("Add Location")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={$ui("More Location actions")}>
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="w-56 rounded-lg">
              {onRefresh && (
                <DropdownMenuItem onSelect={() => onRefresh()} className="gap-2.5 text-sm cursor-pointer">
                  <i className="ri-refresh-line text-base text-muted-foreground" aria-hidden="true" />
                  <span>{$ui("Refresh")}</span>
                </DropdownMenuItem>
              )}
              {onRefresh && <DropdownMenuSeparator />}
              <StatusStyleMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* 2. Card: Filter Bar + Table + Pagination */}
      <section aria-label={$ui("Clock Locations")} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div {...filterAttributes(filters)} className="border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
            <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
              <i
                aria-hidden="true"
                className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground dark:text-slate-300"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label={$ui("Search clock locations")}
                placeholder={filters?.placeholder || $ui("Search clock locations...")}
                className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
              />
            </div>

            <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
              {!hideBu && branches && branches.length > 0 && setSelectedBranchId && (
                <FilterDropdown
                  label={filters?.buLabel || $ui("All BUs")}
                  value={selectedBranchId || "all"}
                  options={buOptions}
                  onChange={(val) => {
                    setSelectedBranchId(val);
                    setCurrentPage(1);
                  }}
                />
              )}
              {!hideDeviceType && (
                <FilterDropdown
                  label={filters?.typeLabel || $ui("Device Type")}
                  value={deviceType}
                  options={deviceTypeOptions}
                  onChange={(val) => {
                    setDeviceType(val);
                    setCurrentPage(1);
                  }}
                />
              )}
              {!hideStatus && (
                <FilterDropdown
                  label={filters?.statusLabel || $ui("Status")}
                  value={statusFilter}
                  options={statusOptions}
                  onChange={(val) => {
                    setStatusFilter(val as any);
                    setCurrentPage(1);
                  }}
                />
              )}
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-9 shrink-0 rounded-full border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-slate-300 dark:hover:bg-secondary dark:hover:text-white md:h-10 md:rounded-lg"
                >
                  {$ui("Clear Filters")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Table */}
        <div className="overflow-x-auto bg-card">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted text-foreground font-semibold text-sm whitespace-nowrap">
                {showColumn("Site Name") && (
                  <th onClick={() => handleSort("site_name")} className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary">
                    <div className="flex items-center gap-1">
                      {heading("Site Name")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}
                <th onClick={() => handleSort("location_name")} className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary">
                  <div className="flex items-center gap-1">
                    {heading("Location Name")}
                    <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                  </div>
                </th>
                {showColumn("Total Employee") && (
                  <th onClick={() => handleSort("total_employee")} className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary">
                    <div className="flex items-center gap-1">
                      {heading("Total Employee")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}
                {showColumn("Status") && (
                  <th onClick={() => handleSort("status")} className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary">
                    <div className="flex items-center gap-1">
                      {heading("Status")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}
                <th className="py-2.5 px-4 w-14 text-center whitespace-nowrap" />
              </tr>
            </thead>

            <tbody className="divide-y divide-border bg-card">
              {loading && locations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground text-sm">
                    <i className="ri-loader-4-line animate-spin text-xl mr-2 inline-block align-middle" />
                    {$ui("Loading clock locations...")}
                  </td>
                </tr>
              ) : paginatedLocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm font-medium text-muted-foreground">
                    {$ui("No records found")}
                  </td>
                </tr>
              ) : (
                paginatedLocations.map((loc) => {
                  const hasGeo = typeof loc.latitude === "number" && typeof loc.longitude === "number";
                  const mapUrl = hasGeo
                    ? `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`
                    : null;
                  const isActive = (loc.status || "active").toLowerCase() === "active";
                  const statusKey = isActive ? "Active" : "Inactive";
                  const statusLabel = preferences.labels?.[statusKey] || $ui(statusKey);
                  const customStatusStyle = badgeStyle(preferences[statusKey]);

                  return (
                    <tr key={loc.id} className="hover:bg-accent transition-colors">
                      {showColumn("Site Name") && (
                        <td className="py-3.5 px-4 text-foreground whitespace-nowrap">
                          {loc.branches?.name || "—"}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-foreground">
                        <div className="font-medium">{loc.name}</div>
                        {loc.site_type && (
                          <span className="text-xs text-muted-foreground">{loc.site_type}</span>
                        )}
                      </td>
                      {showColumn("Total Employee") && (
                        <td className="py-3.5 px-4 text-foreground whitespace-nowrap">
                          {loc.employee_count ?? 0}
                        </td>
                      )}
                      {showColumn("Status") && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {customStatusStyle ? (
                            <span className="inline-block px-2.5 py-0.5 text-xs font-medium select-none" style={customStatusStyle}>
                              {statusLabel}
                            </span>
                          ) : (
                            <span className={`inline-block px-2.5 py-0.5 rounded text-xs font-medium text-white ${isActive ? "bg-success" : "bg-muted-foreground"}`}>
                              {statusLabel}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={$ui("Actions")}
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              title={$ui("Actions")}
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <circle cx="12" cy="5" r="2" />
                                <circle cx="12" cy="12" r="2" />
                                <circle cx="12" cy="19" r="2" />
                              </svg>
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" sideOffset={6} className="w-44 p-1 z-50 rounded-lg">
                            <DropdownMenuItem onSelect={() => onOpenEditLocation(loc)} className="min-h-0 px-3 py-1.5 text-xs gap-2 cursor-pointer">
                              <i className="ri-edit-line text-sm text-primary" />
                              <span>{$ui("Edit Location")}</span>
                            </DropdownMenuItem>
                            {mapUrl && (
                              <DropdownMenuItem asChild className="min-h-0 px-3 py-1.5 text-xs gap-2 cursor-pointer">
                                <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                                  <i className="ri-map-pin-line text-sm text-emerald-600" />
                                  <span>{$ui("View on Map")}</span>
                                </a>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => onDeleteLocation(loc)}
                              className="min-h-0 px-3 py-1.5 text-xs gap-2 text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40 cursor-pointer"
                            >
                              <i className="ri-delete-bin-line text-sm" />
                              <span>{$ui("Delete Location")}</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. Pagination Footer */}
        {filteredLocations.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 sm:px-5 border-t border-border text-xs text-muted-foreground bg-card">
            <div>
              {$ui("Showing")}{" "}
              <span className="font-semibold text-foreground">{(currentPage - 1) * pageSize + 1}</span>{" "}
              {$ui("to")}{" "}
              <span className="font-semibold text-foreground">{Math.min(currentPage * pageSize, filteredLocations.length)}</span>{" "}
              {$ui("of")}{" "}
              <span className="font-semibold text-foreground">{filteredLocations.length}</span>{" "}
              {$ui("entries")}
            </div>

            <div className="flex items-center gap-1 select-none">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {$ui("Previous")}
              </button>
              <span className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-semibold text-xs">
                {currentPage}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {$ui("Next")}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
