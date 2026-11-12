import React, { useState, useMemo, useRef, useEffect } from "react";
import { toast } from "@/components/Toast";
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
  // Search & Filter state
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [deviceType, setDeviceType] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("location_name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // Top action dropdown & row gear menus
  const [topActionMenuOpen, setTopActionMenuOpen] = useState(false);
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  const topActionRef = useRef<HTMLDivElement>(null);
  const rowActionRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (topActionRef.current && !topActionRef.current.contains(event.target as Node)) {
        setTopActionMenuOpen(false);
      }
      if (rowActionRef.current && !rowActionRef.current.contains(event.target as Node)) {
        setOpenRowActionId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setActiveSearch(searchInput.trim());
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
    toast("Sync Locations", "Requesting clock locations sync from ADMS Cloud server...", "info");
    if (onRefresh) onRefresh();
  };

  const handleCloudUpload = () => {
    toast("Push Locations", "Clock location zones dispatched to Cloud attendance service", "success");
  };

  const handleExportLocations = () => {
    if (locations.length === 0) {
      toast("Info", "No locations to export", "info");
      return;
    }
    const csvRows = [
      ["Site Name", "Location Name", "Total Employee", "Status", "Address", "City", "Latitude", "Longitude"],
      ...locations.map((loc) => [
        `"${loc.branches?.name || ""}"`,
        `"${loc.name || ""}"`,
        loc.employee_count ?? 0,
        `"${loc.status || "active"}"`,
        `"${loc.address || ""}"`,
        `"${loc.city || ""}"`,
        loc.latitude ?? "",
        loc.longitude ?? "",
      ]),
    ];
    const blob = new Blob([csvRows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clock_locations_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported", "Clock locations exported as CSV", "success");
  };

  // Filtered and Sorted locations
  const filteredLocations = useMemo(() => {
    return locations
      .filter((loc) => {
        // Search term
        if (activeSearch) {
          const term = activeSearch.toLowerCase();
          const matchName = loc.name?.toLowerCase().includes(term);
          const matchSite = (loc.branches?.name || "").toLowerCase().includes(term);
          const matchAddr = (loc.address || "").toLowerCase().includes(term);
          const matchCity = (loc.city || "").toLowerCase().includes(term);
          if (!matchName && !matchSite && !matchAddr && !matchCity) return false;
        }

        // BU Filter
        if (selectedBranchId && selectedBranchId !== "all" && loc.branch_id !== selectedBranchId) {
          return false;
        }

        // Device Type filter
        if (deviceType !== "all") {
          if (deviceType === "standalone" && loc.site_type?.toLowerCase().includes("access")) return false;
          if (deviceType === "access" && !loc.site_type?.toLowerCase().includes("access")) return false;
        }

        // Status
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
  }, [locations, activeSearch, selectedBranchId, deviceType, statusFilter, sortField, sortOrder]);

  // Paginated locations
  const totalPages = Math.max(1, Math.ceil(filteredLocations.length / pageSize));
  const paginatedLocations = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLocations.slice(start, start + pageSize);
  }, [filteredLocations, currentPage]);

  return (
    <div className="space-y-4 font-sans text-gray-700 dark:text-slate-200">
      {/* 1. Header Bar: "Clock Locations" title on left, cyan sync buttons + "Location ▾" on right */}
      <div className="flex items-center justify-between pb-1">
        <h2 className="text-xl font-normal text-slate-700 dark:text-slate-100 tracking-tight">
          Clock Locations
        </h2>

        {/* Top right actions: [ ☁⤓ ] [ ☁⤒ ] [ Location ▾ ] */}
        <div className="flex items-center gap-2">
          {/* Cyan Download Cloud button */}
          <button
            type="button"
            onClick={handleCloudDownload}
            title="Download / Sync Locations from Cloud"
            className="w-8 h-8 rounded bg-[#00BCD4] hover:bg-[#00ACC1] text-white flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
          >
            <i className="ri-download-cloud-2-line text-lg" />
          </button>

          {/* Cyan Upload Cloud button */}
          <button
            type="button"
            onClick={handleCloudUpload}
            title="Upload / Push Locations to Cloud"
            className="w-8 h-8 rounded bg-[#00BCD4] hover:bg-[#00ACC1] text-white flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
          >
            <i className="ri-upload-cloud-2-line text-lg" />
          </button>

          {/* Location ▾ dropdown button */}
          <div className="relative" ref={topActionRef}>
            <button
              type="button"
              onClick={() => setTopActionMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#1976D2] hover:bg-[#1565C0] text-white text-xs font-medium rounded shadow-xs cursor-pointer transition-colors select-none"
            >
              <span>Location</span>
              <i className="ri-arrow-down-s-line text-sm" />
            </button>

            {topActionMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setTopActionMenuOpen(false);
                    onOpenAddLocation();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <i className="ri-add-line text-sm text-[#1976D2]" />
                  <span>Add Location</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTopActionMenuOpen(false);
                    handleExportLocations();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <i className="ri-file-download-line text-sm text-emerald-600" />
                  <span>Export Locations</span>
                </button>
                {onRefresh && (
                  <button
                    type="button"
                    onClick={() => {
                      setTopActionMenuOpen(false);
                      onRefresh();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <i className="ri-refresh-line text-sm text-gray-500" />
                    <span>Refresh</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Filter & Search Controls Row */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
        {/* Search input with attached blue button */}
        <form onSubmit={handleSearchSubmit} className="flex items-center max-w-xs w-full">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search..."
            className="flex-1 px-3 py-1.5 text-xs text-gray-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-l focus:outline-none focus:border-[#2196F3] dark:focus:border-[#2196F3] shadow-2xs placeholder:text-gray-400"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-[#2196F3] hover:bg-[#1E88E5] text-white rounded-r flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
            title="Search"
          >
            <i className="ri-search-line text-sm font-semibold" />
          </button>
        </form>

        {/* Right filter pills */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* BU Filter (if branches available) */}
          {branches && branches.length > 0 && setSelectedBranchId && (
            <div className="relative">
              <select
                value={selectedBranchId || "all"}
                onChange={(e) => {
                  setSelectedBranchId(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none text-[11px] font-normal text-[#2196F3] dark:text-sky-400 bg-white dark:bg-slate-900 border border-[#2196F3]/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-[#2196F3] max-w-[120px] truncate"
              >
                <option value="all">All BUs</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <i className="ri-arrow-down-s-line text-xs text-[#2196F3] dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          {/* Device Type */}
          <div className="relative">
            <select
              value={deviceType}
              onChange={(e) => {
                setDeviceType(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none text-[11px] font-normal text-[#2196F3] dark:text-sky-400 bg-white dark:bg-slate-900 border border-[#2196F3]/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-[#2196F3]"
            >
              <option value="all">Device Type</option>
              <option value="standalone">Standalone Terminal</option>
              <option value="access">Access Control</option>
            </select>
            <i className="ri-arrow-down-s-line text-xs text-[#2196F3] dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="appearance-none text-[11px] font-normal text-[#2196F3] dark:text-sky-400 bg-white dark:bg-slate-900 border border-[#2196F3]/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-[#2196F3]"
            >
              <option value="all">Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <i className="ri-arrow-down-s-line text-xs text-[#2196F3] dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 3. Clock Locations Data Table */}
      <div
        className="bg-white dark:bg-slate-900 rounded border border-gray-200 dark:border-slate-800 shadow-2xs overflow-hidden"
        ref={rowActionRef}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-200 dark:border-slate-800 text-gray-500 dark:text-slate-400 font-semibold bg-white dark:bg-slate-900">
                {/* Site Name */}
                <th
                  onClick={() => handleSort("site_name")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-gray-800 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Site Name</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-slate-600 text-[11px]" />
                  </div>
                </th>

                {/* Location Name */}
                <th
                  onClick={() => handleSort("location_name")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-gray-800 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Location Name</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-slate-600 text-[11px]" />
                  </div>
                </th>

                {/* Total Employee */}
                <th
                  onClick={() => handleSort("total_employee")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-gray-800 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Total Employee</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-slate-600 text-[11px]" />
                  </div>
                </th>

                {/* Status */}
                <th
                  onClick={() => handleSort("status")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-gray-800 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Status</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-slate-600 text-[11px]" />
                  </div>
                </th>

                {/* Action Header */}
                <th className="py-3 px-4 w-16 text-right whitespace-nowrap"></th>
              </tr>
            </thead>

            <tbody>
              {loading && locations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <i className="ri-loader-4-line animate-spin text-2xl mb-2 inline-block" />
                    <p className="text-xs">Loading clock locations...</p>
                  </td>
                </tr>
              ) : paginatedLocations.length === 0 ? (
                /* Empty state matching the reference screenshot */
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs font-semibold text-gray-800 dark:text-slate-200"
                  >
                    No records found
                  </td>
                </tr>
              ) : (
                paginatedLocations.map((loc) => {
                  const hasGeo = typeof loc.latitude === "number" && typeof loc.longitude === "number";
                  const mapUrl = hasGeo
                    ? `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`
                    : null;
                  const isActionOpen = openRowActionId === loc.id;
                  const isActive = (loc.status || "active").toLowerCase() === "active";

                  return (
                    <tr
                      key={loc.id}
                      className="border-b border-gray-100 dark:border-slate-800 hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Site Name */}
                      <td className="py-3 px-4 text-gray-800 dark:text-slate-200 whitespace-nowrap">
                        {loc.branches?.name || "—"}
                      </td>

                      {/* Location Name */}
                      <td className="py-3 px-4 font-normal text-gray-900 dark:text-white">
                        <div className="font-normal">{loc.name}</div>
                        {loc.site_type && (
                          <span className="text-[10px] text-gray-400 font-normal">
                            {loc.site_type}
                          </span>
                        )}
                      </td>

                      {/* Total Employee */}
                      <td className="py-3 px-4 text-gray-700 dark:text-slate-300 whitespace-nowrap">
                        {loc.employee_count ?? 0}
                      </td>

                      {/* Status badge */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isActive ? (
                          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#26A69A] text-white">
                            Active
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#90A4AE] text-white">
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Action [ ⚙ ▾ ] */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="relative inline-block text-left">
                          <button
                            type="button"
                            onClick={() => setOpenRowActionId(isActionOpen ? null : loc.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#2196F3] text-[#2196F3] rounded text-xs hover:bg-[#2196F3]/10 cursor-pointer transition-colors shadow-2xs"
                            title="Actions"
                          >
                            <i className="ri-settings-3-line text-xs" />
                            <i className="ri-arrow-down-s-line text-xs" />
                          </button>

                          {isActionOpen && (
                            <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowActionId(null);
                                  onOpenEditLocation(loc);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                              >
                                <i className="ri-edit-line text-[#1976D2]" />
                                <span>Edit Location</span>
                              </button>

                              {mapUrl && (
                                <a
                                  href={mapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setOpenRowActionId(null)}
                                  className="w-full px-3 py-1.5 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                >
                                  <i className="ri-map-pin-line text-emerald-600" />
                                  <span>View on Map</span>
                                </a>
                              )}

                              <div className="my-1 border-t border-gray-100 dark:border-slate-800" />

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowActionId(null);
                                  onDeleteLocation(loc);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 cursor-pointer"
                              >
                                <i className="ri-delete-bin-line" />
                                <span>Delete Location</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. Table Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400 bg-white dark:bg-slate-900">
          <span>
            Showing {filteredLocations.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, filteredLocations.length)} of {filteredLocations.length} entries
          </span>

          <div className="flex items-center gap-1 select-none">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 text-gray-500 hover:text-gray-800 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Previous
            </button>
            <button
              type="button"
              className="w-6 h-6 rounded bg-[#1976D2] text-white flex items-center justify-center font-medium text-xs shadow-xs"
            >
              {currentPage}
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-2.5 py-1 text-gray-500 hover:text-gray-800 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
