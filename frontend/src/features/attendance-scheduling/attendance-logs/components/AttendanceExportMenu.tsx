import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useCallback, useContext, useMemo } from "react";
import { Button } from "@/shared/components/ui/button";
import type { AttendanceRecord, AttendanceScheduleOverride, EmployeeSummaryItem, AttendanceTabKey } from "../types";
import {
  exportAttendanceRecordsPDF,
  exportAttendanceRecordsXLSX,
  exportAttendanceSummaryPDF,
  exportAttendanceSummaryXLSX,
} from "../exportUtils";

import type { ManagedShift } from "./shifts-manager/types";
import type { Holiday } from "@/features/leave-holidays";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { MissionDaysContext } from "../services/attendanceMissionDays";
import type { AttendanceExportContext } from "../exports";

interface AttendanceExportMenuProps {
  activeTab: AttendanceTabKey;
  records: AttendanceRecord[];
  summaries: EmployeeSummaryItem[];
  isFourPunchMode?: boolean;
  shifts?: ManagedShift[];
  holidays?: Holiday[];
  scheduleTemplates?: ScheduleTemplate[];
  scheduleOverrides?: AttendanceScheduleOverride[];
  todayYMD?: string;
  disabled?: boolean;
}

type Format = "pdf" | "xlsx";

export const AttendanceExportMenu = memo(function AttendanceExportMenu({
  activeTab,
  records,
  summaries,
  isFourPunchMode = false,
  shifts = [],
  holidays = [],
  scheduleTemplates = [],
  scheduleOverrides,
  todayYMD,
  disabled = false,
}: AttendanceExportMenuProps) {
  const $ui = useAppUiText();
  const missionDays = useContext(MissionDaysContext);
  const exportContext = useMemo<AttendanceExportContext>(() => ({
    shifts,
    scheduleTemplates,
    scheduleOverrideMap: new Map(scheduleOverrides?.map(row => [row.employee_id + "_" + row.date.slice(0, 10), row])),
    holidayMap: new Map(holidays.map((holiday) => [holiday.date, holiday])),
    todayYMD,
    missionDays,
  }), [shifts, scheduleTemplates, scheduleOverrides, holidays, todayYMD, missionDays]);
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<Format | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExport = useCallback(
    async (fmt: Format) => {
      setExporting(fmt);
      setOpen(false);
      try {
        if (activeTab === "summary" || activeTab === "live") {
          if (fmt === "pdf") exportAttendanceSummaryPDF(summaries);
          else if (fmt === "xlsx") await exportAttendanceSummaryXLSX(summaries);
        } else if (fmt === "pdf") {
          exportAttendanceRecordsPDF(records, "Time & Attendance Records Report", isFourPunchMode, exportContext);
        } else if (fmt === "xlsx") {
          await exportAttendanceRecordsXLSX(records, isFourPunchMode, exportContext);
        }
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [activeTab, records, summaries, isFourPunchMode, exportContext]
  );

  const getRecordCount = () => {
    if (activeTab === "summary" || activeTab === "live") {
      return `${summaries.length} members`;
    }
    return `${records.length} logs`;
  };

  const getScopeLabel = () => {
    if (activeTab === "summary" || activeTab === "live") return "Attendance Scorecard";
    return isFourPunchMode ? "4-Punch Attendance" : "Attendance Records";
  };

  const exportOptions = [
    {
      fmt: "pdf" as Format,
      label: `PDF ${getScopeLabel()}`,
      ext: ".pdf",
      desc: isFourPunchMode ? "Print-ready report with 4-punch scans & metrics" : "Print-ready summary with check-in metrics & table",
      icon: "ri-file-pdf-line",
      color: "text-rose-600 bg-rose-50 group-hover:bg-rose-100",
    },
    {
      fmt: "xlsx" as Format,
      label: `Excel ${getScopeLabel()}`,
      ext: ".xlsx",
      desc: isFourPunchMode ? "Detailed multi-session 4-punch workbook" : "Detailed timesheet and check-in spreadsheet",
      icon: "ri-file-excel-2-line",
      color: "text-emerald-600 bg-emerald-50 group-hover:bg-emerald-100",
    },
  ];

  return (
    <div className="relative inline-block" ref={menuRef}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-9 gap-1.5 rounded-lg bg-card text-foreground dark:border-input dark:bg-secondary dark:text-foreground dark:hover:bg-accent md:h-10 md:text-[13px]"
        title={$ui("Export Attendance Records")}
      >
        {exporting ? (
          <span className="w-3 h-3 border-2 border-primary dark:border-blue-400 border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-line text-xs text-primary dark:text-blue-300" />
        )}
        <span>{exporting ? $ui("Exporting...") : $ui("Export")}</span>
        <i className={`ri-arrow-down-s-line text-xs text-muted-foreground dark:text-slate-300 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </Button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-white border border-border rounded-md shadow-lg p-2 z-50">
          <div className="px-3 py-1.5 border-b border-border mb-1 flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider">
              {$ui(getScopeLabel())}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">
              {$ui(getRecordCount())}
            </span>
          </div>

          <div className="space-y-0.5">
            {exportOptions.map((opt) => (
              <button
                key={opt.fmt}
                type="button"
                onClick={() => handleExport(opt.fmt)}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-accent transition-colors text-left cursor-pointer group"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 transition-colors ${opt.color}`}
                >
                  <i className={opt.icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
                      {$ui(opt.label)}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground ml-1">
                      {opt.ext}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-medium truncate mt-0.5">
                    {opt.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
