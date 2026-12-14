import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef, useEffect, useCallback } from "react";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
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
  activeSubView?: "records" | "time-requests" | "request" | "request-for" | "request-new" | "request-settings";
  onSelectSubView?: (subView: "records" | "time-requests" | "request" | "request-for" | "request-new") => void;
  onOpenCreateTimeRequest?: () => void;
  onOpenCreateTimeRequestFor?: () => void;
  onOpenCreateNewTimeRequest?: () => void;
  pendingTimeRequestsCount?: number;
  canManageTimeRequests?: boolean;
  isSuperAdmin?: boolean;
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
  activeMainTab = "attendance",
  setActiveMainTab,
  records = [],
  isFourPunchMode = false,
  shifts = [],
  activeSubView = "records",
  onOpenCreateTimeRequest,
  onOpenCreateTimeRequestFor,
  onOpenCreateNewTimeRequest,
  canManageTimeRequests = true,
  isSuperAdmin = false,
  timeRequests = [],
  onExportTimeRequestsExcel,
  onOpenTimeRequestSetting,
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
              <span>{activeSubView === "time-requests" ? $ui("Time Request") : $ui("Actions")}</span>
              <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${timeRequestMenuOpen ? "rotate-180" : ""}`} />
            </button>

            {timeRequestMenuOpen && (
              <div className="absolute right-0 top-full w-72 max-w-[calc(100vw-2rem)] bg-card border border-border rounded-xl shadow-xl overflow-hidden z-50 divide-y divide-border">
                {activeSubView === "records" ? (
                  <>
                    <div className="py-1">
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

                    <div>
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
                    <div className="pb-1">
                      {isSuperAdmin && onOpenCreateNewTimeRequest && (
                        <button
                          type="button"
                          onClick={() => {
                            setTimeRequestMenuOpen(false);
                            onOpenCreateNewTimeRequest();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-normal text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                        >
                          <i className="ri-add-circle-line text-base text-muted-foreground" />
                          <span>{$ui("Create New Time Request")}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setTimeRequestMenuOpen(false);
                          onOpenCreateTimeRequest?.();
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-normal text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                      >
                        <i className="ri-file-add-line text-base text-muted-foreground" />
                        <span>{$ui("Create Time Request")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTimeRequestMenuOpen(false);
                          onOpenCreateTimeRequestFor?.();
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-normal text-foreground hover:bg-accent transition-colors text-left cursor-pointer group"
                      >
                        <i className="ri-user-shared-line text-base text-muted-foreground" />
                        <span>{$ui("Create Time Request for Member")}</span>
                      </button>
                    </div>

                    <div>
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
          {activeSubView === "time-requests" && isSuperAdmin && onOpenTimeRequestSetting && (
            <DropdownMenu onOpenChange={(open) => { if (open) setTimeRequestMenuOpen(false); }}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={$ui("Time Request Settings")}
                  className="size-9 shrink-0 rounded-xl"
                >
                  <AppIcon className="ri-more-line" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-lg">
                <DropdownMenuItem onSelect={onOpenTimeRequestSetting}>
                  <i className="ri-settings-3-line text-base text-muted-foreground" aria-hidden="true" />
                  {$ui("Time Request Settings")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
    />
  );
});

