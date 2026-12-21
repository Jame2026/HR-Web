import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useMemo, useRef, useEffect } from "react";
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
  // Search & Filter state
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [connectionType, setConnectionType] = useState<"all" | "tcp" | "cloud">("all");
  const [deviceType, setDeviceType] = useState<"all" | "standalone" | "access">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("device_name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // Top action dropdown & row gear menus
  const [topActionMenuOpen, setTopActionMenuOpen] = useState(false);
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);
  const [showCommandsQueue, setShowCommandsQueue] = useState(false);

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
      <div className="flex items-center justify-between pb-1">
        <h2 className="text-xl font-normal text-foreground tracking-tight">{$ui("Devices")}</h2>

        {/* Top right "Devices ▾" button */}
        <div className="relative" ref={topActionRef}>
          <button
            type="button"
            onClick={() => setTopActionMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-primary hover:bg-primary/90 text-white text-xs font-medium rounded shadow-xs cursor-pointer transition-colors select-none"
          >
            <span>{$ui("Devices")}</span>
            <i className="ri-arrow-down-s-line text-sm" />
          </button>

          {topActionMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-48 bg-card border border-border rounded-lg shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onClick={() => {
                  setTopActionMenuOpen(false);
                  onOpenAddDevice();
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-add-line text-sm text-primary" />
                <span>{$ui("Add New Device")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTopActionMenuOpen(false);
                  devices.forEach((d) => onTestPing(d));
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-wifi-line text-sm text-emerald-600" />
                <span>{$ui("Test All Connections")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTopActionMenuOpen(false);
                  devices.forEach((d) => onSyncEmployees(d));
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-user-shared-line text-sm text-purple-600" />
                <span>{$ui("Sync All Devices")}</span>
              </button>
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={() => {
                  setTopActionMenuOpen(false);
                  setShowCommandsQueue((prev) => !prev);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-terminal-box-line text-sm text-muted-foreground" />
                <span>{$ui("View Command Queue")}</span>
              </button>
            </div>
          )}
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
            placeholder={$ui("Search...")}
            className="flex-1 px-3 py-1.5 text-xs text-foreground bg-card border border-input rounded-l focus:outline-none focus:border-primary dark:focus:border-primary shadow-2xs placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white rounded-r flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
            title={$ui("Search")}
          >
            <i className="ri-search-line text-sm font-semibold" />
          </button>
        </form>

        {/* Right filter pills */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* BU Filter */}
          {branches && branches.length > 0 && setSelectedBranchId && (
            <div className="relative">
              <select
                value={selectedBranchId || "all"}
                onChange={(e) => {
                  setSelectedBranchId(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none text-[11px] font-normal text-primary dark:text-sky-400 bg-card border border-primary/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-primary max-w-[120px] truncate"
              >
                <option value="all">{$ui("All BUs")}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <i className="ri-arrow-down-s-line text-xs text-primary dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          {/* Connection Type */}
          <div className="relative">
            <select
              value={connectionType}
              onChange={(e) => {
                setConnectionType(e.target.value as any);
                setCurrentPage(1);
              }}
              className="appearance-none text-[11px] font-normal text-primary dark:text-sky-400 bg-card border border-primary/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-primary"
            >
              <option value="all">{$ui("Connection Type")}</option>
              <option value="tcp">TCP/IP</option>
              <option value="cloud">{$ui("Cloud ADMS")}</option>
            </select>
            <i className="ri-arrow-down-s-line text-xs text-primary dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Device Type */}
          <div className="relative">
            <select
              value={deviceType}
              onChange={(e) => {
                setDeviceType(e.target.value as any);
                setCurrentPage(1);
              }}
              className="appearance-none text-[11px] font-normal text-primary dark:text-sky-400 bg-card border border-primary/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-primary"
            >
              <option value="all">{$ui("Device Type")}</option>
              <option value="standalone">{$ui("Standalone Terminal")}</option>
              <option value="access">{$ui("Access Control")}</option>
            </select>
            <i className="ri-arrow-down-s-line text-xs text-primary dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="appearance-none text-[11px] font-normal text-primary dark:text-sky-400 bg-card border border-primary/50 dark:border-sky-500/60 rounded-full pl-3 pr-6 py-1 focus:outline-none cursor-pointer shadow-2xs hover:border-primary"
            >
              <option value="all">{$ui("Status")}</option>
              <option value="active">{$ui("Active")}</option>
              <option value="inactive">{$ui("Inactive")}</option>
            </select>
            <i className="ri-arrow-down-s-line text-xs text-primary dark:text-sky-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 3. Devices Data Table */}
      <div className="bg-card rounded border border-border shadow-2xs overflow-hidden" ref={rowActionRef}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-muted-foreground font-semibold bg-card">
                {/* BU */}
                <th
                  onClick={() => handleSort("bu")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-foreground dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>{$ui("BU")}</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-foreground text-[11px]" />
                  </div>
                </th>

                {/* Device Name */}
                <th
                  onClick={() => handleSort("device_name")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-foreground dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>{$ui("Device Name")}</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-foreground text-[11px]" />
                  </div>
                </th>

                {/* Brand */}
                <th className="py-3 px-4 whitespace-nowrap">{$ui("Brand")}</th>

                {/* Description */}
                <th className="py-3 px-4 whitespace-nowrap">{$ui("Description")}</th>

                {/* Last Synchronized */}
                <th
                  onClick={() => handleSort("last_sync")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-foreground dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>{$ui("Last Synchronized")}</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-foreground text-[11px]" />
                  </div>
                </th>

                {/* Status */}
                <th
                  onClick={() => handleSort("status")}
                  className="py-3 px-4 cursor-pointer select-none whitespace-nowrap hover:text-foreground dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>{$ui("Status")}</span>
                    <i className="ri-expand-up-down-line text-gray-300 dark:text-foreground text-[11px]" />
                  </div>
                </th>

                {/* Actions */}
                <th className="py-3 px-4 text-right whitespace-nowrap w-16" />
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
                  const isRowMenuOpen = openRowActionId === device.id;
                  const isPinging = testingPingId === device.id;
                  const isSyncing = syncingDeviceId === device.id;

                  return (
                    <tr
                      key={device.id}
                      className="hover:bg-accent transition-colors"
                    >
                      {/* BU */}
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
                      <td className="py-3.5 px-4 font-normal text-foreground whitespace-nowrap">
                        {brand}
                      </td>

                      {/* Description */}
                      <td className="py-3.5 px-4 text-muted-foreground max-w-xs truncate">
                        {device.device_model || ""}
                      </td>

                      {/* Last Synchronized */}
                      <td className="py-3.5 px-4 font-normal text-foreground whitespace-nowrap">
                        {$ui(formatSyncTime(device.last_sync_at || device.created_at))}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-3 py-0.5 text-[11px] font-semibold text-white rounded select-none ${
                            isActive ? "bg-success" : "bg-gray-400"
                          }`}
                        >
                          {isActive ? $ui("Active") : $ui("Inactive")}
                        </span>
                      </td>

                      {/* Gear Dropdown Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenRowActionId(isRowMenuOpen ? null : device.id)
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 border border-sky-300 dark:border-sky-700 text-primary dark:text-sky-400 bg-card hover:bg-sky-50 dark:hover:bg-slate-800 rounded text-xs cursor-pointer shadow-2xs select-none transition-colors"
                          title={$ui("Actions")}
                        >
                          <i className="ri-settings-3-line text-xs" />
                          <i className="ri-arrow-down-s-line text-xs" />
                        </button>

                        {/* Action Menu */}
                        {isRowMenuOpen && (
                          <div className="absolute right-4 top-10 w-44 bg-card border border-border rounded-lg shadow-xl py-1 z-50 text-left animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRowActionId(null);
                                onOpenEditDevice(device);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                            >
                              <i className="ri-edit-line text-sm text-primary" />
                              <span>{$ui("Edit Device")}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isPinging}
                              onClick={() => {
                                setOpenRowActionId(null);
                                onTestPing(device);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <i className="ri-wifi-line text-sm text-emerald-600" />
                              <span>{isPinging ? $ui("Testing...") : $ui("Test Connection")}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSyncing}
                              onClick={() => {
                                setOpenRowActionId(null);
                                onSyncEmployees(device);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <i className="ri-user-shared-line text-sm text-purple-600" />
                              <span>{isSyncing ? $ui("Syncing...") : $ui("Sync Users")}</span>
                            </button>

                            <div className="my-1 border-t border-border" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenRowActionId(null);
                                onDeleteDevice(device);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                            >
                              <i className="ri-delete-bin-line text-sm" />
                              <span>{$ui("Delete Device")}</span>
                            </button>
                          </div>
                        )}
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
          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground bg-card">
            <div>{$ui("Showing")}{$ui(Math.min(filteredDevices.length, (currentPage - 1) * pageSize + 1))}{" "}{$ui("to")}{" "}
              {$ui(Math.min(filteredDevices.length, currentPage * pageSize))}{" "}{$ui("of")}{" "}{filteredDevices.length}{" "}{$ui("entries")}</div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-border hover:bg-accent disabled:opacity-40 cursor-pointer"
              >{$ui("Previous")}</button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 rounded text-xs font-semibold cursor-pointer ${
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
                className="px-2.5 py-1 rounded border border-border hover:bg-accent disabled:opacity-40 cursor-pointer"
              >{$ui("Next")}</button>
            </div>
          </div>
        )}
      </div>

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
