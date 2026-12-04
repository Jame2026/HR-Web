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
      subtitle={activeSubView === "time-requests" ? $ui("Adjustment Requests") : $ui("Historical Logs")}
      mobileActionsLabel={activeSubView === "records" ? $ui("Historical Logs") : undefined}
      breadcrumbs={
        activeSubView === "time-requests"
          ? [
              { label: "Workforce Operations", href: "/dashboard" },
              { label: "Attendance & Timesheets", href: "/attendance" },
              { label: "Time Request" },
            ]
          : [
              { label: "Workforce Operations", href: "/dashboard" },
              { label: "Attendance & Timesheets" },
            ]
      }
      actions={
        canManageTimeRequests ? (
          <div className="relative inline-block" ref={timeRequestMenuRef}>
            <button
              type="button"
              onClick={() => setTimeRequestMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap"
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
        ) : undefined
      }
    />
  );
});

