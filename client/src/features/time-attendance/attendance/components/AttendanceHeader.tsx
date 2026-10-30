import { memo, useState, useRef, useEffect, useCallback } from "react";
import type { AttendanceTabKey, AttendanceRecord, EmployeeSummaryItem, TimeRequest } from "../types";
import type { ManagedShift } from "./shifts-manager/types";
import { AttendanceExportMenu } from "./AttendanceExportMenu";
import { exportAttendanceRecordsXLSX } from "../exportUtils";
import { toast } from "@/components/Toast";

interface AttendanceHeaderProps {
  currentTime: Date;
  activeTab?: AttendanceTabKey;
  dateRangeBounds: { start: string; end: string } | null;
  canViewAll: boolean;
  hasEmployee: boolean;
  onExportCSV?: () => void;
  onOpenLogModal: () => void;
  activeMainTab?: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
  setActiveMainTab?: (tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours") => void;
  records?: AttendanceRecord[];
  summaries?: EmployeeSummaryItem[];
  isFourPunchMode?: boolean;
  shifts?: ManagedShift[];
  activeSubView?: "records" | "time-requests" | "request" | "request-for";
  onSelectSubView?: (subView: "records" | "time-requests" | "request" | "request-for") => void;
  onOpenCreateTimeRequest?: () => void;
  onOpenCreateTimeRequestFor?: () => void;
  pendingTimeRequestsCount?: number;
  canManageTimeRequests?: boolean;
  onSyncFromDevice?: () => void;
  timeRequests?: TimeRequest[];
  onOpenTimeRequestSetting?: () => void;
}

export const AttendanceHeader = memo(function AttendanceHeader({
  currentTime,
  activeTab = "records",
  dateRangeBounds,
  canViewAll,
  hasEmployee,
  onExportCSV,
  onOpenLogModal,
  activeMainTab = "attendance",
  setActiveMainTab,
  records = [],
  summaries = [],
  isFourPunchMode = false,
  shifts = [],
  activeSubView = "records",
  onSelectSubView,
  onOpenCreateTimeRequest,
  onOpenCreateTimeRequestFor,
  pendingTimeRequestsCount = 0,
  canManageTimeRequests = true,
  onSyncFromDevice,
  timeRequests = [],
  onOpenTimeRequestSetting,
}: AttendanceHeaderProps) {
  const [timeRequestMenuOpen, setTimeRequestMenuOpen] = useState(false);
  const timeRequestMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (timeRequestMenuRef.current && !timeRequestMenuRef.current.contains(e.target as Node)) {
        setTimeRequestMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExportAttendanceExcel = useCallback(async () => {
    try {
      await exportAttendanceRecordsXLSX(records, isFourPunchMode, shifts);
      toast("Export Complete", "Attendance logs exported to Excel.", "success");
    } catch (err: any) {
      toast("Export Failed", err.message || "Failed to export attendance records.", "error");
    }
  }, [records, isFourPunchMode, shifts]);

  const handleExportTimeRequestsExcel = useCallback(() => {
    if (!timeRequests || timeRequests.length === 0) {
      toast("No Data", "There are no time requests to export.", "info");
      return;
    }
    const headers = [
      "No",
      "Employee Code",
      "Employee Name",
      "Adjustment Date",
      "Requested Punch In",
      "Requested Punch Out",
      "Reason",
      "Remark",
      "Supervisor",
      "Status",
      "Date Requested",
    ];
    const rows = timeRequests.map((r, idx) => [
      idx + 1,
      `"${r.employees?.employee_code || ""}"`,
      `"${r.employees?.first_name || ""} ${r.employees?.last_name || ""}"`.trim(),
      `"${r.date}"`,
      `"${r.requested_time_in || ""}"`,
      `"${r.requested_time_out || ""}"`,
      `"${(r.reason || "").replace(/"/g, '""')}"`,
      `"${(r.remark || "").replace(/"/g, '""')}"`,
      `"${r.approvers?.first_name || ""} ${r.approvers?.last_name || ""}"`.trim() || '"Unassigned"',
      `"${r.status}"`,
      `"${new Date(r.created_at).toLocaleDateString()}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `time_requests_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Export Successful", "Time requests report downloaded.", "success");
  }, [timeRequests]);

  if (activeMainTab !== "attendance") {
    return null;
  }

  return (
    <div className="mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 dark:text-slate-400 uppercase tracking-wider mb-1">
            <span>Workforce Operations</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span className="text-[#253C7D] dark:text-sky-400 font-bold">Attendance &amp; Timesheets</span>
            {activeSubView === "time-requests" && (
              <>
                <i className="ri-arrow-right-s-line text-xs" />
                <span className="text-[#253C7D] dark:text-sky-400 font-bold">Time Request</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5 flex-wrap">
            {activeSubView === "time-requests" ? "Time Request" : "Attendance Logs"}
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#253C7D]/10 dark:bg-sky-950/60 text-[#253C7D] dark:text-sky-300">
              {activeSubView === "time-requests" ? "Adjustment Requests" : "Historical Logs"}
            </span>
          </h1>
          {activeSubView !== "time-requests" && (
            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-1">
              Track daily employee check-ins, work hours, attendance history, and log manual entries.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
          {activeSubView !== "time-requests" && (
            <div className="bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-2xl px-3.5 py-2 shadow-2xs flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#253C7D] to-[#17254E] text-white flex items-center justify-center text-sm shadow-xs">
                <i className="ri-time-line" />
              </div>
              <div>
                <p className="text-sm font-black text-gray-900 dark:text-slate-100 leading-tight">
                  {currentTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </p>
                <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500">
                  {currentTime.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                </p>
              </div>
            </div>
          )}

          {canManageTimeRequests && (
            <div className="relative inline-block" ref={timeRequestMenuRef}>
              {/* Primary Action Button - Matches Corarl HR Screenshot 1 & 2 */}
              <button
                type="button"
                onClick={() => setTimeRequestMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-2 bg-[#253C7D] hover:bg-[#1a2d61] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98 whitespace-nowrap"
              >
                <span>{activeSubView === "time-requests" ? "Time Request" : "Attendance Logs"}</span>
                {pendingTimeRequestsCount > 0 && activeSubView !== "time-requests" && (
                  <span className="px-1.5 py-0.2 text-[10px] font-extrabold bg-amber-400 text-amber-950 rounded-full animate-pulse">
                    {pendingTimeRequestsCount}
                  </span>
                )}
                <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${timeRequestMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Dropdown Menu - Exactly as shown in Corarl HR Screenshots */}
              {timeRequestMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 divide-y divide-gray-100 dark:divide-slate-800">
                  {activeSubView === "records" ? (
                    <>
                      {/* Corarl HR Screenshot 1 Items */}
                      <div className="py-1">
                        {/* 1. Sync From Device */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            if (onSyncFromDevice) {
                              onSyncFromDevice();
                            } else {
                              toast("Device Sync", "Fetching latest punch logs from biometric terminals...", "info");
                            }
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-refresh-line text-sm text-gray-400 group-hover:text-[#253C7D] dark:group-hover:text-sky-400" />
                          <span>Sync From Device</span>
                        </button>

                        {/* 2. Time Request (Navigates to Time Request List - Highlighted in Red Box) */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onSelectSubView?.("time-requests");
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-gray-800 dark:text-slate-100 hover:bg-blue-50/80 dark:hover:bg-slate-800 hover:text-[#253C7D] dark:hover:text-sky-300 transition-colors text-left cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5">
                            <i className="ri-time-line text-sm text-[#253C7D] dark:text-sky-400" />
                            <span className="font-bold">Time Request</span>
                          </div>
                          {pendingTimeRequestsCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-white font-extrabold animate-pulse">
                              {pendingTimeRequestsCount}
                            </span>
                          )}
                        </button>

                        {/* 3. Schedule Request */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            setActiveMainTab?.("attendance-schedule");
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-calendar-event-line text-sm text-gray-400 group-hover:text-[#253C7D] dark:group-hover:text-sky-400" />
                          <span>Schedule Request</span>
                        </button>
                      </div>

                      {/* 4. Export to Excel & Manual Log */}
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            handleExportAttendanceExcel();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400" />
                          <span>Export to Excel</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenLogModal();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-fingerprint-line text-sm text-gray-400 group-hover:text-[#253C7D] dark:group-hover:text-sky-400" />
                          <span>Log Attendance Manually</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Corarl HR Screenshot 2 Items */}
                      <div className="py-1">
                        {/* 1. Create Time Request */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenCreateTimeRequest?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-time-line text-sm text-[#253C7D] dark:text-sky-400" />
                          <span>Create Time Request</span>
                        </button>

                        {/* 2. Create Time Request For */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenCreateTimeRequestFor?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-user-add-line text-sm text-gray-400 group-hover:text-[#253C7D] dark:group-hover:text-sky-400" />
                          <span>Create Time Request For</span>
                        </button>

                        {/* 3. Time Request Setting */}
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            if (onOpenTimeRequestSetting) {
                              onOpenTimeRequestSetting();
                            } else {
                              toast(
                                "Time Request Settings",
                                "Approval Policy: Supervisor / Line Manager must review punch requests. Self-approval by the target employee is restricted.",
                                "info"
                              );
                            }
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-settings-3-line text-sm text-gray-400 group-hover:text-[#253C7D] dark:group-hover:text-sky-400" />
                          <span>Time Request Setting</span>
                        </button>
                      </div>

                      {/* 4. Attendance Logs & Export */}
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onSelectSubView?.("records");
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#253C7D] dark:text-sky-400 hover:bg-blue-50/80 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-calendar-check-line text-sm text-[#253C7D] dark:text-sky-400" />
                          <span>Attendance Logs</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            handleExportTimeRequestsExcel();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400" />
                          <span>Export to Excel</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {activeSubView !== "time-requests" && (
            <AttendanceExportMenu
              activeTab={activeTab}
              records={records}
              summaries={summaries}
              isFourPunchMode={isFourPunchMode}
              shifts={shifts}
            />
          )}
        </div>
      </div>
    </div>
  );
});

