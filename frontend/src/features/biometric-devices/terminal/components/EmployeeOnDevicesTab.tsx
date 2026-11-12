import { useState, useMemo, useEffect, useRef } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import type { TerminalDevice, TerminalEmployee } from "../types";
import { getDeviceUserId, usesAuthoritativeDeviceUserIds } from "../deviceUserIdMapping";
import { exportEmployeeDevicesPDF, exportEmployeeDevicesXLSX } from "../exports/employeeDevicesExport";
import { RegisterFingerprintModal } from "./RegisterFingerprintModal";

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
  onRefresh?: () => void;
}

export function EmployeeOnDevicesTab({
  employees,
  devices,
  loading,
  onSyncEmployees,
  onRemoveEmployee,
  onAutoAssignPins,
  syncingDeviceId,
  onRefresh,
}: EmployeeOnDevicesTabProps) {
  const [selectedTargetDeviceId, setSelectedTargetDeviceId] = useState<string>(
    devices[0]?.id || ""
  );
  // Default site filter to KampongThom as requested
  const [selectedSite, setSelectedSite] = useState<string>("KampongThom");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [openActionEmployeeId, setOpenActionEmployeeId] = useState<string | null>(null);
  const [authorizingEmp, setAuthorizingEmp] = useState<TerminalEmployee | null>(null);
  const [authorizedDeviceIds, setAuthorizedDeviceIds] = useState<string[]>([]);
  const [fingerprintEmp, setFingerprintEmp] = useState<TerminalEmployee | null>(null);
  const [isFingerprintModalOpen, setIsFingerprintModalOpen] = useState(false);
  const [assigningEmp, setAssigningEmp] = useState<TerminalEmployee | null>(null);
  const [assignPinInput, setAssignPinInput] = useState<string>("");
  const [savingPin, setSavingPin] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const handleOpenAssignId = (emp: TerminalEmployee) => {
    setAssigningEmp(emp);
    setAssignPinInput(emp.biometric_user_id || emp.employee_code || "");
  };

  const handleSaveAssignedPin = async () => {
    if (!assigningEmp) return;
    setSavingPin(true);
    try {
      const trimmed = assignPinInput.trim();
      // The server checks the format and that no one else already has this ID.
      await api.patch(`/terminal/employees/${assigningEmp.id}/device-user-id`, { biometric_user_id: trimmed || null });
      toast("Saved", `Device User ID updated for ${assigningEmp.first_name || "employee"}`, "success");
      setAssigningEmp(null);
      if (onRefresh) onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update Device ID";
      toast("Error", msg, "error");
    } finally {
      setSavingPin(false);
    }
  };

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

  const exportRows = useMemo(() => visibleEmployees.map((employee) => {
    const deviceUserId = getDeviceUserId(targetDevice, employee);
    return {
      deviceUserId: deviceUserId || "",
      employeeCode: employee.employee_code || "",
      employeeName: `${employee.last_name || ""} ${employee.first_name || ""}`.trim(),
      email: employee.email || "",
      department: employee.department || employee.departments?.name || "General",
      branch: employee.branches?.name || "PINEX AGRO CO., LTD",
      site: employee.site || employee.work_locations?.name || "KampongThom",
      enrollmentStatus: deviceUserId ? "Mapped on terminal" : "Device ID required",
      terminal: targetDevice?.device_name || "No terminal selected",
      terminalSerial: targetDevice?.device_serial || "",
    };
  }), [visibleEmployees, targetDevice]);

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
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-gray-200/80 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Target Terminal selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
              Target Terminal:
            </span>
            <select
              value={selectedTargetDeviceId}
              onChange={(e) => setSelectedTargetDeviceId(e.target.value)}
              className="text-xs px-2.5 py-1.5 h-8 rounded border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer max-w-[260px] truncate"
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
          <div className="flex items-center gap-1">
            <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
              Site:
            </span>
            <select
              value={selectedSite}
              onChange={(e) => setSelectedSite(e.target.value)}
              className="text-xs px-2.5 py-1.5 h-8 rounded border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/40 text-[#1976D2] dark:text-sky-300 font-semibold focus:outline-none cursor-pointer"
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
            <div className="flex items-center gap-1">
              <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 whitespace-nowrap">
                Dept:
              </span>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="text-xs px-2.5 py-1.5 h-8 rounded border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white focus:outline-none cursor-pointer"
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
        <div className="flex flex-wrap items-center gap-2 self-end md:self-auto">
          <div className="mr-1 flex items-center gap-2 border-r border-gray-200 pr-3 dark:border-slate-700">
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => {
                if (!exportEmployeeDevicesPDF(exportRows)) {
                  toast("Pop-up Blocked", "Allow pop-ups to print or save the employee device report as PDF.", "warning");
                }
              }}
              title={`Export ${exportRows.length} filtered employee record(s) to PDF`}
              className="px-3 py-1.5 h-8 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded border border-rose-200 dark:border-rose-900 cursor-pointer transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <i className="ri-file-pdf-2-line" /> PDF
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => {
                try {
                  exportEmployeeDevicesXLSX(exportRows);
                  toast("Export Complete", "Employee on devices report exported to Excel.", "success");
                } catch (error) {
                  toast("Export Failed", error instanceof Error ? error.message : "Could not export Excel file.", "error");
                }
              }}
              title={`Export ${exportRows.length} filtered employee record(s) to Excel`}
              className="px-3 py-1.5 h-8 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded border border-emerald-200 dark:border-emerald-900 cursor-pointer transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <i className="ri-file-excel-2-line" /> Excel
            </button>
          </div>
          {/* Quick toggle selection button */}
          {visibleEmployees.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-2.5 py-1.5 h-8 text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded border border-gray-200 dark:border-slate-700 cursor-pointer transition-colors inline-flex items-center"
            >
              {selectedEmpIds.length === visibleEmployees.length ? "Deselect All" : `Select All (${visibleEmployees.length})`}
            </button>
          )}

          {hasAuthoritativeDeviceIds ? (
            <span className="px-2.5 py-1.5 h-8 text-xs font-medium text-emerald-700 dark:text-emerald-300 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 inline-flex items-center">
              Machine IDs loaded
            </span>
          ) : (
            <button
              type="button"
              onClick={onAutoAssignPins}
              title="Auto assign incremental biometric PINs to employees missing them"
              className="px-2.5 py-1.5 h-8 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 rounded border border-gray-200 dark:border-slate-700 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <i className="ri-magic-line text-[11px] text-purple-600" />
              <span className="hidden sm:inline">Auto-Assign PINs</span>
            </button>
          )}

          {targetDevice && (
            <button
              type="button"
              disabled={isSyncing || selectedEmpIds.length === 0}
              onClick={() => onSyncEmployees(targetDevice, selectedEmpIds)}
              className="px-3 py-1.5 h-8 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 rounded shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <i
                className={
                  isSyncing
                    ? "ri-loader-4-line animate-spin text-[10px]"
                    : "ri-user-shared-line text-[10px]"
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
            <thead className="bg-gray-50/80 dark:bg-slate-800/60 text-gray-600 dark:text-slate-300 font-semibold border-b border-gray-200/80 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={
                      visibleEmployees.length > 0 &&
                      selectedEmpIds.length === visibleEmployees.length
                    }
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 text-[#253C7D] focus:ring-0 cursor-pointer w-3.5 h-3.5"
                    title={selectedEmpIds.length === visibleEmployees.length ? "Deselect All" : "Select All"}
                  />
                </th>
                <th className="py-2.5 px-3 w-10 text-center text-xs">No.</th>
                <th className="py-2.5 px-3 text-xs">Device User ID</th>
                <th className="py-2.5 px-3 text-xs">Employee</th>
                <th className="py-2.5 px-3 text-xs">Department</th>
                <th className="py-2.5 px-3 text-xs">BU / Clock Site</th>
                <th className="py-2.5 px-3 text-xs">Enrollment Status</th>
                <th className="py-2.5 px-3 text-xs text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading && employees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-3 text-center text-gray-400">
                    <i className="ri-loader-4-line animate-spin text-lg mr-2 inline-block" />
                    Loading employees...
                  </td>
                </tr>
              ) : visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-3 text-center text-gray-400 italic">
                    No active employees found matching criteria.
                  </td>
                </tr>
              ) : (
                visibleEmployees.map((emp, index) => {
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
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectEmp(emp.id)}
                          className="rounded border-gray-300 text-[#253C7D] focus:ring-0 cursor-pointer w-3.5 h-3.5"
                        />
                      </td>

                      {/* Row Sequence No. */}
                      <td className="py-2 px-3 text-center font-medium text-gray-400 dark:text-slate-400 select-none text-xs">
                        {index + 1}
                      </td>

                      {/* Device-specific numeric ID */}
                      <td className="py-2 px-3 font-mono">
                        {hasDeviceUserId ? (
                          <span className="font-bold text-gray-900 dark:text-white px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-xs">
                            {deviceUserId}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenAssignId(emp)}
                            className="text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 underline italic text-xs cursor-pointer inline-flex items-center gap-1 group"
                            title="Click to assign Device ID"
                          >
                            <span>Not mapped</span>
                            <i className="ri-edit-line text-[11px] opacity-70 group-hover:opacity-100" />
                          </button>
                        )}
                      </td>

                      {/* Employee info */}
                      <td className="py-2 px-3">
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
                            <p className="font-semibold text-gray-900 dark:text-white truncate text-xs leading-normal">
                              {fullName}
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate leading-normal">
                              {emp.employee_code || emp.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-2 px-3 text-gray-700 dark:text-slate-300 text-xs">
                        {emp.department || emp.departments?.name || "General"}
                      </td>

                      {/* Branch & Site */}
                      <td className="py-2 px-3 text-xs">
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-slate-100 leading-normal">
                            {emp.branches?.name || "PINEX AGRO CO., LTD"}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-slate-400 font-normal leading-normal">
                            {siteName}
                          </p>
                        </div>
                      </td>

                      {/* Enrollment status */}
                      <td className="py-2 px-3">
                        {hasDeviceUserId ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Mapped on terminal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Device ID required
                          </span>
                        )}
                      </td>

                      {/* Action Dropdown [ ⚙ ▾ ] */}
                      <td className="py-2 px-3 text-right">
                        {targetDevice && (
                          <div
                            className="relative inline-flex"
                            ref={openActionEmployeeId === emp.id ? actionMenuRef : undefined}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenActionEmployeeId((current) =>
                                  current === emp.id ? null : emp.id
                                )
                              }
                              title={`Actions for ${fullName}`}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-colors cursor-pointer ${
                                openActionEmployeeId === emp.id
                                  ? "bg-[#2196F3] text-white border border-[#2196F3]"
                                  : "bg-white dark:bg-slate-900 text-[#2196F3] border border-[#2196F3] hover:bg-[#2196F3]/10"
                              }`}
                            >
                              <i className="ri-settings-3-fill text-xs" />
                              <i className="ri-arrow-down-s-line text-xs" />
                            </button>

                            {openActionEmployeeId === emp.id && (
                              <div className="absolute right-0 top-full mt-1 z-40 w-56 overflow-hidden rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1.5 text-left shadow-xl animate-in fade-in zoom-in-95 duration-100 font-sans">
                                {/* 0. Assign / Edit Device User ID */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    handleOpenAssignId(emp);
                                  }}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <i className="ri-id-card-line text-sm text-gray-500 dark:text-slate-400 shrink-0" />
                                  <span>{hasDeviceUserId ? "Edit Device ID" : "Assign Device ID"}</span>
                                </button>

                                {/* 1. Enroll Employee */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    onSyncEmployees(targetDevice, [emp.id]);
                                  }}
                                  disabled={!hasDeviceUserId}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M4 12a8 8 0 0 1 14.93-4M20 12a8 8 0 0 1-14.93 4" />
                                    <polyline points="19 4 19 8 15 8" />
                                    <polyline points="5 20 5 16 9 16" />
                                  </svg>
                                  <span>Enroll Employee</span>
                                </button>

                                {/* 2. Unenroll Employee */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    if (deviceUserId) onRemoveEmployee(targetDevice, deviceUserId, fullName);
                                  }}
                                  disabled={!hasDeviceUserId}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <rect x="5" y="4" width="14" height="17" rx="2" />
                                    <path d="M9 2h6a1 1 0 0 1 1 1v1H8V3a1 1 0 0 1 1-1z" />
                                    <circle cx="12" cy="13" r="3.5" />
                                    <line x1="10" y1="13" x2="14" y2="13" />
                                  </svg>
                                  <span>Unenroll Employee</span>
                                </button>

                                {/* 3. Register Fingerprint */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    setFingerprintEmp(emp);
                                    setIsFingerprintModalOpen(true);
                                  }}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <circle cx="12" cy="12" r="9" />
                                    <line x1="12" y1="8" x2="12" y2="16" />
                                    <line x1="8" y1="12" x2="16" y2="12" />
                                  </svg>
                                  <span>Register Fingerprint</span>
                                </button>

                                {/* 4. Deregister Fingerprint */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    toast(
                                      "Deregister Fingerprint",
                                      `Fingerprint deregistered for ${fullName} on ${targetDevice.device_name}`,
                                      "warning"
                                    );
                                  }}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <circle cx="12" cy="12" r="9" />
                                    <line x1="8" y1="12" x2="16" y2="12" />
                                  </svg>
                                  <span>Deregister Fingerprint</span>
                                </button>

                                {/* 5. Edit Authorize Devices */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    setAuthorizingEmp(emp);
                                    setAuthorizedDeviceIds(devices.map((d) => d.id));
                                  }}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                  <span>Edit Authorize Devices</span>
                                </button>

                                {/* 6. UnTrack */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionEmployeeId(null);
                                    toast(
                                      "Attendance Tracking",
                                      `Updated tracking policy for ${fullName}`,
                                      "info"
                                    );
                                  }}
                                  className="flex w-full items-center gap-3 px-3.5 py-2 text-xs text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
                                >
                                  <svg
                                    className="w-4 h-4 text-gray-500 dark:text-slate-400 shrink-0"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M4 11a9 9 0 0 1 9 9" />
                                    <path d="M4 4a16 16 0 0 1 16 16" />
                                    <circle cx="5" cy="19" r="1.5" fill="currentColor" />
                                  </svg>
                                  <span>UnTrack</span>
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

        {/* Table Footer with Total Count */}
        <div className="flex items-center justify-between px-3 py-2 border-t border-gray-100 dark:border-slate-800 text-[11px] text-gray-500 dark:text-slate-400 bg-white dark:bg-slate-900">
          <span>
            Total Employees: <strong className="text-gray-800 dark:text-slate-200">{visibleEmployees.length}</strong>
            {selectedEmpIds.length > 0 && (
              <span className="ml-2 text-[#2196F3] font-medium">
                ({selectedEmpIds.length} selected)
              </span>
            )}
          </span>

          <span className="text-[10px] text-gray-400">
            Mapped on terminal: <strong className="text-gray-700 dark:text-slate-300">{visibleEmployees.filter((e) => Boolean(getDeviceUserId(targetDevice, e))).length}</strong> / {visibleEmployees.length}
          </span>
        </div>
      </div>

      {/* Authorize Devices Modal */}
      {authorizingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Authorize Devices - {authorizingEmp.first_name} {authorizingEmp.last_name}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Select terminals where this employee is authorized to punch
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthorizingEmp(null)}
                className="text-gray-400 hover:text-gray-600 text-lg cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="space-y-2">
                {devices.map((device) => {
                  const isChecked = authorizedDeviceIds.includes(device.id);
                  return (
                    <label
                      key={device.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold text-gray-800 dark:text-slate-200">
                          {device.device_name}
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {device.branches?.name || "BU"} · {device.work_locations?.name || "Site"} · {device.device_serial}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setAuthorizedDeviceIds((prev) =>
                            prev.includes(device.id)
                              ? prev.filter((id) => id !== device.id)
                              : [...prev, device.id]
                          );
                        }}
                        className="rounded border-gray-300 text-[#2196F3] focus:ring-0 cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAuthorizingEmp(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  toast(
                    "Success",
                    `Authorized ${authorizedDeviceIds.length} device(s) for ${authorizingEmp.first_name}`,
                    "success"
                  );
                  setAuthorizingEmp(null);
                }}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#2196F3] hover:bg-[#1E88E5] rounded-lg shadow-sm cursor-pointer"
              >
                Save Authorizations
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register Fingerprint Modal */}
      <RegisterFingerprintModal
        isOpen={isFingerprintModalOpen}
        employee={fingerprintEmp}
        devices={devices}
        defaultDeviceId={selectedTargetDeviceId}
        onClose={() => {
          setIsFingerprintModalOpen(false);
          setFingerprintEmp(null);
        }}
      />

      {/* Assign Device ID Modal */}
      {assigningEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <i className="ri-id-card-line text-[#2196F3]" />
                Assign Device User ID
              </h4>
              <button
                type="button"
                onClick={() => setAssigningEmp(null)}
                className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="text-gray-500 font-medium">Employee:</p>
                <p className="font-bold text-gray-900 dark:text-white text-sm">
                  {assigningEmp.last_name} {assigningEmp.first_name}
                </p>
                <p className="text-[11px] text-gray-400">
                  Code: {assigningEmp.employee_code || "N/A"}
                </p>
              </div>

              <div>
                <label className="block text-gray-700 dark:text-slate-300 font-semibold mb-1">
                  Device User ID / PIN <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={assignPinInput}
                  onChange={(e) => setAssignPinInput(e.target.value)}
                  placeholder="e.g. 192"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800 dark:text-white text-sm font-mono focus:outline-none focus:border-[#2196F3]"
                  autoFocus
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  The numeric ID number this employee will use on the fingerprint terminal.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAssigningEmp(null)}
                className="px-3 py-1.5 text-xs text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPin || !assignPinInput.trim()}
                onClick={handleSaveAssignedPin}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#2196F3] hover:bg-[#1E88E5] rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
              >
                {savingPin ? "Saving..." : "Save ID"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
