import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef, useEffect, useCallback } from "react";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import type { AttendanceTabKey, AttendanceRecord, EmployeeSummaryItem, TimeRequest } from "../types"; import type { ManagedShift } from "./shifts-manager/types";
import { exportAttendanceRecordsXLSX, exportTimeRequestsXLSX } from "../exportUtils"; import { toast } from "@/components/Toast";

interface AttendanceHeaderProps {
  activeTab?: AttendanceTabKey;
  dateRangeBounds: { start: string; end: string } | null;
  canViewAll: boolean;
  hasEmployee: boolean;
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
  // On phones the search moves up beside the section button; the filter toolbar
  // renders its own copy from `sm` upward.
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
}

export const AttendanceHeader = memo(function AttendanceHeader({
  activeTab = "records",
  dateRangeBounds,
  canViewAll,
  hasEmployee,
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
  searchValue = "",
  onSearchChange,
  searchPlaceholder,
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
    <PageHeader
      title={activeSubView === "time-requests" ? $ui("Time Request") : $ui("Time & Attendance Hub")}
      subtitle={activeSubView === "time-requests" ? $ui("Adjustment Requests") : undefined}
      actionsClassName="max-sm:flex-nowrap"
      actions={
        <>
          {onSearchChange && activeSubView === "records" && (
            <div className="relative min-w-0 flex-1 sm:hidden">
              <i className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
                aria-label={searchPlaceholder ?? $ui("Search name, notes")}
                placeholder={searchPlaceholder ?? $ui("Search name, notes")}
                className="h-9 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
          )}
          {canManageTimeRequests && (
          <div className="relative inline-block" ref={timeRequestMenuRef}>
            <button
              type="button"
              onClick={() => setTimeRequestMenuOpen((prev) => !prev)}
              className="inline-flex shrink-0 items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap max-sm:px-3"
            >
              <span>{activeSubView === "time-requests" ? $ui("Time Request") : $ui("Attendance Logs")}</span>
              <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${timeRequestMenuOpen ? "rotate-180" : ""}`} />
            </button>

            {timeRequestMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-56 bg-card border border-border rounded-xl shadow-xl py-1 z-50 divide-y divide-border">
                {activeSubView === "records" ? (
                  <>
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setTimeRequestMenuOpen(false);
                          onSelectSubView?.("time-requests");
                        }}
                        className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent hover:text-primary transition-colors text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-2.5">
                          <i className="ri-time-line text-sm text-primary" />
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
                        <i className="ri-calendar-event-line text-sm text-muted-foreground group-hover:text-primary" />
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
                        <i className="ri-file-excel-2-line text-sm text-success" />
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
                        <i className="ri-time-line text-sm text-primary" />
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
                        <i className="ri-user-add-line text-sm text-muted-foreground group-hover:text-primary" />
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
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-accent transition-colors text-left cursor-pointer group"
                      >
                        <i className="ri-calendar-check-line text-sm text-primary" />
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
                        <i className="ri-file-excel-2-line text-sm text-success" />
                        <span>{$ui("Export to Excel")}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          )}
        </>
      }
    />
  );
});

