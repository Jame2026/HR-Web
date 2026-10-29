import React, { useState, useMemo, useEffect, useRef } from "react";
import type { TerminalDevice, TerminalEmployee } from "../types";
import { getDeviceUserId, usesAuthoritativeDeviceUserIds } from "../deviceUserIdMapping";

const normalizeSiteName = (siteName?: string | null) =>
  (siteName || "").trim().toLocaleLowerCase();

const getAssignedSiteName = (employee: TerminalEmployee) =>
  employee.work_locations?.name || employee.site || "";

interface EmployeeOnDevicesTabProps {
  employees: TerminalEmployee[];
  devices: TerminalDevice[];
  loading: boolean;
  onSyncEmployees: (device: TerminalDevice, specificEmpIds?: string[]) => void;
  onRemoveEmployee: (device: TerminalDevice, pin: string, empName: string) => void;
  onAutoAssignPins: () => void;
  syncingDeviceId: string | null;
}

export function EmployeeOnDevicesTab({
  employees,
  devices,
  loading,
  onSyncEmployees,
  onRemoveEmployee,
  onAutoAssignPins,
  syncingDeviceId,
}: EmployeeOnDevicesTabProps) {
  const [selectedTargetDeviceId, setSelectedTargetDeviceId] = useState<string>(
    devices[0]?.id || ""
  );
  // Default site filter to KampongThom as requested
  const [selectedSite, setSelectedSite] = useState<string>("KampongThom");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [openActionEmployeeId, setOpenActionEmployeeId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeActionMenu = (event: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setOpenActionEmployeeId(null);
      }
    };
    document.addEventListener("mousedown", closeActionMenu);
    return () => document.removeEventListener("mousedown", closeActionMenu);
  }, []);

  // Unique sites for filter
  const sites = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      const siteName = getAssignedSiteName(e);
      if (siteName) set.add(siteName);
    });
    // Ensure KampongThom is present
    if (!set.has("KampongThom")) set.add("KampongThom");
    return Array.from(set).sort();
  }, [employees]);

  // Unique departments for filter
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      const dept = e.department || e.departments?.name;
      if (dept) set.add(dept);
    });
    return Array.from(set).sort();
  }, [employees]);

  const targetDevice = devices.find((d) => d.id === selectedTargetDeviceId) || devices[0];
  const isSyncing = targetDevice && syncingDeviceId === targetDevice.id;
  const hasAuthoritativeDeviceIds = usesAuthoritativeDeviceUserIds(targetDevice);

  // Filtered employees by site & department
  const visibleEmployees = useMemo(() => {
    return employees.filter((e) => {
      // Department filter
      if (selectedDepartment !== "all") {
        const dept = e.department || e.departments?.name;
        if (dept !== selectedDepartment) return false;
      }

      // Site filter
      if (selectedSite !== "all") {
        // A location must match exactly. This prevents employees from other
        // sites with similar names being included in the sync selection.
        if (normalizeSiteName(getAssignedSiteName(e)) !== normalizeSiteName(selectedSite)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const aId = getDeviceUserId(targetDevice, a);
      const bId = getDeviceUserId(targetDevice, b);
      const aNumber = aId && /^\d+$/.test(aId) ? Number(aId) : Number.POSITIVE_INFINITY;
      const bNumber = bId && /^\d+$/.test(bId) ? Number(bId) : Number.POSITIVE_INFINITY;
      return aNumber - bNumber;
    });
  }, [employees, selectedSite, selectedDepartment, targetDevice]);

  // Automatically select all visible employees when filtered list changes (select all KampongThom)
  useEffect(() => {
    if (visibleEmployees.length > 0) {
      setSelectedEmpIds(visibleEmployees.map((e) => e.id));
    } else {
      setSelectedEmpIds([]);
    }
  }, [visibleEmployees]);

  const toggleSelectAll = () => {
    if (selectedEmpIds.length === visibleEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(visibleEmployees.map((e) => e.id));
    }
  };

  const toggleSelectEmp = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-4">
      {/* Control bar */}
      <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-gray-200/80 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Target Terminal selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
              Target Terminal:
            </span>
            <select
              value={selectedTargetDeviceId}
              onChange={(e) => setSelectedTargetDeviceId(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer max-w-[210px] truncate"
            >
              {devices.length === 0 && <option value="">No Terminals Registered</option>}
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.device_name} ({d.device_serial})
                </option>
              ))}
            </select>
          </div>

          {/* Site Filter (default: KampongThom) */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
              Site:
            </span>
            <select
              value={selectedSite}
              onChange={(e) => setSelectedSite(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/40 text-[#1976D2] dark:text-sky-300 font-semibold focus:outline-none cursor-pointer"
            >
              <option value="all">All Sites</option>
              {sites.map((site) => (
                <option key={site} value={site}>
                  {site}
                </option>
              ))}
            </select>
          </div>

          {/* Department filter */}
          {departments.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
                Dept:
              </span>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          {/* Quick toggle selection button */}
          {visibleEmployees.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-2.5 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 cursor-pointer transition-colors"
            >
              {selectedEmpIds.length === visibleEmployees.length ? "Deselect All" : `Select All (${visibleEmployees.length})`}
            </button>
          )}

          {hasAuthoritativeDeviceIds ? (
            <span className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30">
              Machine IDs loaded
            </span>
          ) : (
            <button
              type="button"
              onClick={onAutoAssignPins}
              title="Auto assign incremental biometric PINs to employees missing them"
              className="px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5 transition-colors"
            >
              <i className="ri-magic-line text-sm text-purple-600" />
              <span className="hidden sm:inline">Auto-Assign PINs</span>
            </button>
          )}

          {targetDevice && (
            <button
              type="button"
              disabled={isSyncing || selectedEmpIds.length === 0}
              onClick={() => onSyncEmployees(targetDevice, selectedEmpIds)}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <i
                className={
                  isSyncing
                    ? "ri-loader-4-line animate-spin text-sm"
                    : "ri-user-shared-line text-sm"
                }
              />
              <span>
                {isSyncing
                  ? "Syncing..."
                  : `Sync Selected (${selectedEmpIds.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-slate-800/60 text-gray-500 dark:text-slate-400 font-semibold border-b border-gray-200/80 dark:border-slate-800">
              <tr>
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      visibleEmployees.length > 0 &&
                      selectedEmpIds.length === visibleEmployees.length
                    }
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 text-[#253C7D] focus:ring-0 cursor-pointer"
                    title={selectedEmpIds.length === visibleEmployees.length ? "Deselect All" : "Select All"}
                  />
                </th>
                <th className="p-3">Device User ID</th>
                <th className="p-3">Employee</th>
                <th className="p-3">Department</th>
                <th className="p-3">BU / Clock Site</th>
                <th className="p-3">Enrollment Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading && employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400">
                    <i className="ri-loader-4-line animate-spin text-lg mr-2 inline-block" />
                    Loading employees...
                  </td>
                </tr>
              ) : visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400 italic">
                    No active employees found matching criteria.
                  </td>
                </tr>
              ) : (
                visibleEmployees.map((emp) => {
                  const isSelected = selectedEmpIds.includes(emp.id);
                  const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim();
                  const siteName = emp.site || emp.work_locations?.name || "KampongThom";
                  const deviceUserId = getDeviceUserId(targetDevice, emp);
                  const hasDeviceUserId = Boolean(deviceUserId);

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-gray-50/50 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
                      }`}
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectEmp(emp.id)}
                          className="rounded border-gray-300 text-[#253C7D] focus:ring-0 cursor-pointer"
                        />
                      </td>

                      {/* Device-specific numeric ID */}
                      <td className="p-3 font-mono">
                        {hasDeviceUserId ? (
                          <span className="font-bold text-gray-900 dark:text-white px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700">
                            {deviceUserId}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 italic text-[11px]">
                            Not mapped
                          </span>
                        )}
                      </td>

                      {/* Employee info */}
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          {emp.avatar_url ? (
                            <img
                              src={emp.avatar_url}
                              alt={fullName}
                              className="w-7 h-7 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-slate-700 text-[#253C7D] dark:text-[#29ABE2] font-bold text-[10px] flex items-center justify-center shrink-0">
                              {emp.first_name?.[0]}
                              {emp.last_name?.[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 dark:text-white truncate">
                              {fullName}
                            </p>
                            <p className="text-[10px] text-gray-400 truncate">
                              {emp.employee_code || emp.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="p-3 text-gray-600 dark:text-slate-300">
                        {emp.department || emp.departments?.name || "General"}
                      </td>

                      {/* Branch & Site */}
                      <td className="p-3 text-gray-600 dark:text-slate-300">
                        <div>
                          <p className="font-medium text-gray-800 dark:text-slate-200">
                            {emp.branches?.name || "PINEX AGRO CO., LTD"}
                          </p>
                          <p className="text-[10px] text-gray-400 font-mono">
                            {siteName}
                          </p>
                        </div>
                      </td>

                      {/* Enrollment status */}
                      <td className="p-3">
                        {hasDeviceUserId ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Mapped on terminal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Device ID required
                          </span>
                        )}
                      </td>

                      {/* Single action */}
                      <td className="p-3 text-right">
                        {targetDevice && (
                          <div
                            className="relative inline-flex"
                            ref={openActionEmployeeId === emp.id ? actionMenuRef : undefined}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenActionEmployeeId((current) => current === emp.id ? null : emp.id)}
                              title={`Manage ${fullName} on ${targetDevice.device_name}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#1976D2] dark:text-sky-300 hover:bg-blue-50 dark:hover:bg-slate-800 rounded border border-[#1976D2]/50 dark:border-sky-700 cursor-pointer"
                            >
                              <i className="ri-settings-3-line text-sm" />
                              <i className={`ri-arrow-down-s-line text-sm transition-transform ${openActionEmployeeId === emp.id ? "rotate-180" : ""}`} />
                            </button>

                            {openActionEmployeeId === emp.id && (
                              <div className="absolute right-0 top-full mt-1 z-30 w-48 overflow-hidden rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 text-left shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    onSyncEmployees(targetDevice, [emp.id]);
                                  }}
                                  disabled={!hasDeviceUserId}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <i className="ri-user-add-line text-sm text-emerald-600" />
                                  Enroll Employee
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    if (deviceUserId) onRemoveEmployee(targetDevice, deviceUserId, fullName);
                                  }}
                                  disabled={!hasDeviceUserId}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <i className="ri-user-unfollow-line text-sm text-rose-500" />
                                  Unenroll Employee
                                </button>
                              </div>
                            )}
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
      </div>
    </div>
  );
}
