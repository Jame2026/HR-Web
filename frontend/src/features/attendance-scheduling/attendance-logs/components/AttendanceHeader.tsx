import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef, useEffect, useCallback } from "react";
import type { AttendanceTabKey, AttendanceRecord, EmployeeSummaryItem, TimeRequest } from "../types"; import type { ManagedShift } from "./shifts-manager/types";
import { exportAttendanceRecordsXLSX, exportTimeRequestsXLSX } from "../exportUtils"; import { toast } from "@/components/Toast";

interface AttendanceHeaderProps {
  currentTime: Date;
  activeTab?: AttendanceTabKey;
  dateRangeBounds: { start: string; end: string } | null;
  canViewAll: boolean;
  hasEmployee: boolean;
  onExportCSV?: () => void;
  onOpenLogModal?: () => void;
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
  onExportTimeRequestsExcel?: () => void;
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
  onExportTimeRequestsExcel,
}: AttendanceHeaderProps) {
  const $ui = useAppUiText();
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
      toast(appUiText("Export Complete"), appUiText("Attendance logs exported to Excel."), "success");
    } catch (err: any) {
      toast(appUiText("Export Failed"), err.message || appUiText("Failed to export attendance records."), "error");
    }
  }, [records, isFourPunchMode, shifts]);

  const handleExportTimeRequestsExcel = useCallback(async () => {
    if (onExportTimeRequestsExcel) {
      onExportTimeRequestsExcel();
      return;
    }
    if (!timeRequests || timeRequests.length === 0) {
      toast(appUiText("No Data"), appUiText("There are no time requests to export."), "info");
      return;
    }
    try {
      await exportTimeRequestsXLSX(timeRequests);
      toast(appUiText("Export Complete"), appUiText("Time requests report exported to Excel."), "success");
    } catch (err: any) {
      toast(appUiText("Export Failed"), err.message || appUiText("Failed to export time requests."), "error");
    }
  }, [onExportTimeRequestsExcel, timeRequests]);

  if (activeMainTab !== "attendance") {
    return null;
  }

  return (
    <div className="mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
            <span>{$ui("Workforce Operations")}</span>
            <i className="ri-arrow-right-s-line text-xs" />
            <span className="text-primary dark:text-sky-400 font-bold">{$ui("Attendance & Timesheets")}</span>
            {activeSubView === "time-requests" && (
              <>
                <i className="ri-arrow-right-s-line text-xs" />
                <span className="text-primary dark:text-sky-400 font-bold">{$ui("Time Request")}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5 flex-wrap">
            {activeSubView === "time-requests" ? $ui("Time Request") : $ui("Time & Attendance Hub")}
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 dark:bg-sky-950/60 text-primary dark:text-sky-300">
              {activeSubView === "time-requests" ? $ui("Adjustment Requests") : $ui("Historical Logs")}
            </span>
          </h1>
          {activeSubView !== "time-requests" && (
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Track daily employee check-ins, work hours, attendance history, and log manual entries.")}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
          {activeSubView !== "time-requests" && (
            <div className="bg-white border border-border rounded-2xl px-3.5 py-2 shadow-2xs flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center text-sm shadow-xs">
                <i className="ri-time-line" />
              </div>
              <div>
                <p className="text-sm font-black text-foreground leading-tight">
                  {$ui(currentTime.toLocaleTimeString(getUiLocale("en-US"), { hour: "2-digit", minute: "2-digit", second: "2-digit" }))}
                </p>
                <p className="text-[10px] font-bold text-muted-foreground">
                  {$ui(currentTime.toLocaleDateString(getUiLocale("en-US"), { weekday: "short", month: "short", day: "numeric" }))}
                </p>
              </div>
            </div>
          )}

          {canManageTimeRequests && (
            <div className="relative inline-block" ref={timeRequestMenuRef}>
              <button
                type="button"
                onClick={() => setTimeRequestMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#1a2d61] text-primary-foreground px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap"
              >
                <span>{activeSubView === "time-requests" ? $ui("Time Request") : $ui("Attendance Logs")}</span>
                <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${timeRequestMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {timeRequestMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white border border-border rounded-xl shadow-xl py-1 z-50 divide-y divide-border">
                  {activeSubView === "records" ? (
                    <>
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onSelectSubView?.("time-requests");
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-foreground hover:bg-blue-50/80 dark:hover:bg-slate-800 hover:text-primary dark:hover:text-sky-300 transition-colors text-left cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5">
                            <i className="ri-time-line text-sm text-primary dark:text-sky-400" />
                            <span className="font-bold">{$ui("Time Request")}</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            setActiveMainTab?.("attendance-schedule");
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-calendar-event-line text-sm text-muted-foreground group-hover:text-primary dark:group-hover:text-sky-400" />
                          <span>{$ui("Schedule Request")}</span>
                        </button>
                      </div>

                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            handleExportAttendanceExcel();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400" />
                          <span>{$ui("Export to Excel")}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenCreateTimeRequest?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-time-line text-sm text-primary dark:text-sky-400" />
                          <span>{$ui("Create Time Request")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenCreateTimeRequestFor?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-user-add-line text-sm text-muted-foreground group-hover:text-primary dark:group-hover:text-sky-400" />
                          <span>{$ui("Create Time Request For")}</span>
                        </button>

                      </div>

                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onSelectSubView?.("records");
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-primary dark:text-sky-400 hover:bg-blue-50/80 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-calendar-check-line text-sm text-primary dark:text-sky-400" />
                          <span>{$ui("Attendance Logs")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            handleExportTimeRequestsExcel();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400" />
                          <span>{$ui("Export to Excel")}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

