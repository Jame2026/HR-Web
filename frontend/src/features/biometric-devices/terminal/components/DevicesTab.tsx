import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useContext, useState, useMemo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { FilterDropdown } from "@/shared/components/ui/filter-dropdown";
import { badgeStyle, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, filterAttributes, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import "@/features/attendance-scheduling/attendance-logs/components/recordFilters.css";
import type { TerminalDevice, BiometricDeviceCommand } from "../types";

interface DevicesTabProps {
  devices: TerminalDevice[];
  commands: BiometricDeviceCommand[];
  loading: boolean;
  branches?: { id: string; name: string }[];
  selectedBranchId?: string;
  setSelectedBranchId?: (id: string) => void;
  onOpenAddDevice: () => void;
  onOpenEditDevice: (device: TerminalDevice, mode?: "edit" | "assign") => void;
  onDeleteDevice: (device: TerminalDevice) => void;
  onTestPing: (device: TerminalDevice) => void;
  onSyncEmployees: (device: TerminalDevice) => void;
  testingPingId: string | null;
  syncingDeviceId: string | null;
}

type SortField = "bu" | "device_name" | "last_sync" | "status";
type SortOrder = "asc" | "desc";

function formatSyncTime(dateStr?: string | null): string {
  if (!dateStr) return "28/10/2026 1:40:00 PM";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "28/10/2026 1:40:00 PM";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} ${ampm}`;
  } catch {
    return "28/10/2026 1:40:00 PM";
  }
}

export function DevicesTab({
  devices,
  commands,
  loading,
  branches,
  selectedBranchId,
  setSelectedBranchId,
  onOpenAddDevice,
  onOpenEditDevice,
  onDeleteDevice,
  onTestPing,
  onSyncEmployees,
  testingPingId,
  syncingDeviceId,
}: DevicesTabProps) {
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const { columns, filters, hiddenColumns, hiddenControls } = preferences;
  const showColumn = (name: ColumnName) => name === "Device Name" || !hiddenColumns?.includes(name);
  const heading = (name: ColumnName, fallback: string = name) => (
    <span style={columnStyle(columns?.[name])}>{columns?.[name]?.label?.trim() || $ui(fallback)}</span>
  );
  const hideBu = Boolean(hiddenControls?.includes("BU"));
  const hideConnection = Boolean(hiddenControls?.includes("Connection Type"));
  const hideDeviceType = Boolean(hiddenControls?.includes("Device Type"));
  const hideStatus = Boolean(hiddenControls?.includes("Status"));

  // Search & Filter state
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [connectionType, setConnectionType] = useState<"all" | "tcp" | "cloud">("all");
  const [deviceType, setDeviceType] = useState<"all" | "standalone" | "access">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("device_name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // Top action dropdown
  const [showCommandsQueue, setShowCommandsQueue] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setActiveSearch(value.trim());
    setCurrentPage(1);
  };

  const hasFilters = Boolean(
    activeSearch
    || (selectedBranchId && selectedBranchId !== "all")
    || connectionType !== "all"
    || deviceType !== "all"
    || statusFilter !== "all",
  );

  const clearFilters = () => {
    setSearchInput("");
    setActiveSearch("");
    setSelectedBranchId?.("all");
    setConnectionType("all");
    setDeviceType("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const buOptions = [
    { value: "all", label: filters?.buLabel || $ui("All BUs") },
    ...(branches || []).map((b) => ({ value: b.id, label: b.name })),
  ];

  const connectionOptions = [
    { value: "all", label: filters?.connectionLabel || $ui("Connection Type") },
    { value: "tcp", label: "TCP/IP" },
    { value: "cloud", label: $ui("Cloud ADMS") },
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

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  // Filtered and Sorted devices
  const filteredDevices = useMemo(() => {
    return devices
      .filter((d) => {
        // Search term
        if (activeSearch) {
          const term = activeSearch.toLowerCase();
          const matchName = d.device_name?.toLowerCase().includes(term);
          const matchSerial = d.device_serial?.toLowerCase().includes(term);
          const matchSite = (d.work_locations?.name || d.branches?.name || "").toLowerCase().includes(term);
          const matchIp = (d.device_ip || "").toLowerCase().includes(term);
          if (!matchName && !matchSerial && !matchSite && !matchIp) return false;
        }

        // BU Filter
        if (selectedBranchId && selectedBranchId !== "all" && d.branch_id !== selectedBranchId) {
          return false;
        }

        // Connection Type
        if (connectionType === "tcp" && !d.device_ip) return false;
        if (connectionType === "cloud" && d.device_ip) return false;

        // Status
        if (statusFilter === "active" && d.status !== "online" && d.status !== "active") return false;
        if (statusFilter === "inactive" && (d.status === "online" || d.status === "active")) return false;

        return true;
      })
      .sort((a, b) => {
        let valA = "";
        let valB = "";
        if (sortField === "bu") {
          valA = (a.branches?.name || a.work_locations?.name || "").toLowerCase();
          valB = (b.branches?.name || b.work_locations?.name || "").toLowerCase();
        } else if (sortField === "device_name") {
          valA = (a.device_name || "").toLowerCase();
          valB = (b.device_name || "").toLowerCase();
        } else if (sortField === "last_sync") {
          valA = a.last_sync_at || a.created_at || "";
          valB = b.last_sync_at || b.created_at || "";
        } else if (sortField === "status") {
          valA = a.status || "";
          valB = b.status || "";
        }
        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
  }, [devices, activeSearch, connectionType, statusFilter, sortField, sortOrder, selectedBranchId]);

  // Paginated devices
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / pageSize));
  const paginatedDevices = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredDevices.slice(start, start + pageSize);
  }, [filteredDevices, currentPage]);

  return (
    <div className="space-y-4 font-sans text-foreground">
      {/* 1. Header Bar: "Devices" title on left, "Devices ▾" button on right */}
      <div className="flex items-center justify-between pt-1 pb-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Devices")}</h1>

        {/* Top right: "+ Add Device" button + "..." more actions menu */}
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" onClick={onOpenAddDevice}>
            <AppIcon className="ri-add-line size-4" />
            {$ui("Add New Device")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={$ui("More Device actions")}>
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="w-56 rounded-lg">
              <DropdownMenuItem onSelect={() => devices.forEach((d) => onTestPing(d))} className="gap-2.5 text-sm cursor-pointer">
                <i className="ri-wifi-line text-base text-emerald-600" aria-hidden="true" />
                <span>{$ui("Test All Connections")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => devices.forEach((d) => onSyncEmployees(d))} className="gap-2.5 text-sm cursor-pointer">
                <i className="ri-user-shared-line text-base text-purple-600" aria-hidden="true" />
                <span>{$ui("Sync All Devices")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShowCommandsQueue((prev) => !prev)} className="gap-2.5 text-sm cursor-pointer">
                <i className="ri-terminal-box-line text-base text-muted-foreground" aria-hidden="true" />
                <span>{$ui("View Command Queue")}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <StatusStyleMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* 2. Card: Filter Bar + Table + Pagination */}
      <section aria-label={$ui("Devices")} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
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
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label={$ui("Search devices")}
                placeholder={filters?.placeholder || $ui("Search devices...")}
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

              {!hideConnection && (
                <FilterDropdown
                  label={filters?.connectionLabel || $ui("Connection Type")}
                  value={connectionType}
                  options={connectionOptions}
                  onChange={(val) => {
                    setConnectionType(val as any);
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
                    setDeviceType(val as any);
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

        {/* 3. Devices Data Table */}
        <div className="overflow-x-auto bg-card">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted text-foreground font-semibold text-sm whitespace-nowrap">
                {/* BU */}
                {showColumn("BU") && (
                  <th
                    onClick={() => handleSort("bu")}
                    className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary"
                  >
                    <div className="flex items-center gap-1">
                      {heading("BU")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}

                {/* Device Name */}
                <th
                  onClick={() => handleSort("device_name")}
                  className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary"
                >
                  <div className="flex items-center gap-1">
                    {heading("Device Name")}
                    <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                  </div>
                </th>

                {/* Brand */}
                {showColumn("Brand") && <th className="py-2.5 px-4 whitespace-nowrap">{heading("Brand")}</th>}

                {/* Description */}
                {showColumn("Description") && <th className="py-2.5 px-4 whitespace-nowrap">{heading("Description")}</th>}

                {/* Last Synchronized */}
                {showColumn("Last Synchronized") && (
                  <th
                    onClick={() => handleSort("last_sync")}
                    className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary"
                  >
                    <div className="flex items-center gap-1">
                      {heading("Last Synchronized")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}

                {/* Status */}
                {showColumn("Status") && (
                  <th
                    onClick={() => handleSort("status")}
                    className="py-2.5 px-4 cursor-pointer select-none whitespace-nowrap hover:text-primary"
                  >
                    <div className="flex items-center gap-1">
                      {heading("Status")}
                      <i className="ri-expand-up-down-line text-muted-foreground/60 text-xs" />
                    </div>
                  </th>
                )}

                {/* Actions */}
                <th className="py-2.5 px-4 text-center whitespace-nowrap w-14" />
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {loading && devices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <i className="ri-loader-4-line animate-spin text-xl mr-2" />{$ui("Loading devices...")}</td>
                </tr>
              ) : paginatedDevices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground italic">{$ui("No devices found.")}</td>
                </tr>
              ) : (
                paginatedDevices.map((device) => {
                  const buName = device.branches?.name || $ui("Unassigned");
                  const siteName = device.work_locations?.name;
                  const connectionBadge = device.device_ip ? "TCP/IP" : "Cloud ADMS";
                  const brand = "ZK";
                  const isActive = device.status === "online" || device.status === "active";
                  const statusKey = isActive ? "Active" : "Inactive";
                  const statusLabel = preferences.labels?.[statusKey] || $ui(statusKey);
                  const customStatusStyle = badgeStyle(preferences[statusKey]);
                  const isPinging = testingPingId === device.id;
                  const isSyncing = syncingDeviceId === device.id;

                  return (
                    <tr
                      key={device.id}
                      className="hover:bg-accent transition-colors"
                    >
                      {/* BU */}
                      {showColumn("BU") && (
                        <td className="py-3.5 px-4 font-normal text-foreground whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div>
                              <p>{buName}</p>
                              {siteName && <p className="text-[10px] text-muted-foreground">{siteName}</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenEditDevice(device, "assign")}
                              aria-label={`${$ui("Assign BU")} ${device.device_name}`}
                              className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/5 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                            >
                              <i aria-hidden="true" className="ri-building-4-line" />
                              {$ui("Assign BU")}
                            </button>
                          </div>
                        </td>
                      )}

                      {/* Device Name + Badges */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <p className="font-normal text-foreground">
                            {device.device_name}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-block px-1.5 py-0.2 text-[10px] text-muted-foreground bg-card border border-border rounded select-none">{$ui("Standalone Terminal")}</span>
                            <span className="inline-block px-1.5 py-0.2 text-[10px] text-muted-foreground bg-card border border-border rounded font-mono select-none">
                              {connectionBadge}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Brand */}
                      {showColumn("Brand") && (
                        <td className="py-3.5 px-4 font-normal text-foreground whitespace-nowrap">
                          {brand}
                        </td>
                      )}

                      {/* Description */}
                      {showColumn("Description") && (
                        <td className="py-3.5 px-4 text-muted-foreground max-w-xs truncate">
                          {device.device_model || ""}
                        </td>
                      )}

                      {/* Last Synchronized */}
                      {showColumn("Last Synchronized") && (
                        <td className="py-3.5 px-4 font-normal text-foreground whitespace-nowrap">
                          {$ui(formatSyncTime(device.last_sync_at || device.created_at))}
                        </td>
                      )}

                      {/* Status Badge */}
                      {showColumn("Status") && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {customStatusStyle ? (
                            <span className="inline-block px-3 py-0.5 text-[11px] font-semibold select-none" style={customStatusStyle}>
                              {statusLabel}
                            </span>
                          ) : (
                            <span
                              className={`inline-block px-3 py-0.5 text-[11px] font-semibold text-white rounded select-none ${
                                isActive ? "bg-success" : "bg-gray-400"
                              }`}
                            >
                              {statusLabel}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Action Menu (3 dots) */}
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
                          <DropdownMenuContent align="end" sideOffset={6} className="w-44 p-1 z-50">
                            <DropdownMenuItem
                              onSelect={() => onOpenEditDevice(device)}
                              className="min-h-0 px-3 py-1.5 text-xs gap-2 cursor-pointer"
                            >
                              <i className="ri-edit-line text-sm text-primary" />
                              <span>{$ui("Edit Device")}</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={isPinging}
                              onSelect={() => onTestPing(device)}
                              className="min-h-0 px-3 py-1.5 text-xs gap-2 cursor-pointer"
                            >
                              <i className="ri-wifi-line text-sm text-emerald-600" />
                              <span>{isPinging ? $ui("Testing...") : $ui("Test Connection")}</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={isSyncing}
                              onSelect={() => onSyncEmployees(device)}
                              className="min-h-0 px-3 py-1.5 text-xs gap-2 cursor-pointer"
                            >
                              <i className="ri-user-shared-line text-sm text-purple-600" />
                              <span>{isSyncing ? $ui("Syncing...") : $ui("Sync Users")}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => onDeleteDevice(device)}
                              className="min-h-0 px-3 py-1.5 text-xs gap-2 text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40 cursor-pointer"
                            >
                              <i className="ri-delete-bin-line text-sm" />
                              <span>{$ui("Delete Device")}</span>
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

        {/* 4. Table Pagination Footer */}
        {filteredDevices.length > 0 && (
          <div className="px-4 py-3 sm:px-5 border-t border-border flex items-center justify-between text-xs text-muted-foreground bg-card">
            <div>
              {$ui("Showing")}{" "}
              <span className="font-semibold text-foreground">{Math.min(filteredDevices.length, (currentPage - 1) * pageSize + 1)}</span>{" "}
              {$ui("to")}{" "}
              <span className="font-semibold text-foreground">{Math.min(filteredDevices.length, currentPage * pageSize)}</span>{" "}
              {$ui("of")}{" "}
              <span className="font-semibold text-foreground">{filteredDevices.length}</span>{" "}
              {$ui("entries")}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-border hover:bg-accent disabled:opacity-40 cursor-pointer"
              >{$ui("Previous")}</button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold cursor-pointer ${
                      currentPage === pageNum
                        ? "bg-primary text-white"
                        : "border border-border text-foreground hover:bg-accent"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-border hover:bg-accent disabled:opacity-40 cursor-pointer"
              >{$ui("Next")}</button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Collapsible Command Queue Viewer */}
      {showCommandsQueue && (
        <div className="bg-card rounded border border-border p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <i className="ri-terminal-box-line text-primary" />{$ui("ZKTeco Hardware Command Queue")}</h4>
            <button
              type="button"
              onClick={() => setShowCommandsQueue(false)}
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              <i className="ri-close-line" />
            </button>
          </div>

          {commands.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-2">{$ui("No recent commands queued for terminals.")}</p>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 font-mono text-[11px]">
              {commands.map((cmd) => (
                <div
                  key={cmd.id}
                  className="p-1.5 rounded bg-muted border border-border flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-[10px]">
                      {cmd.device_serial}
                    </span>
                    <span className="truncate">{cmd.command}</span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                      cmd.status === "completed"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {cmd.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
