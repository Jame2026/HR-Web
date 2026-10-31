import { memo, useState, useEffect, useRef, useCallback } from "react";
import type { AttendanceRecord, EmployeeSummaryItem, AttendanceTabKey } from "../types";
import {
  exportAttendanceRecordsPDF,
  exportAttendanceRecordsXLSX,
  exportAttendanceRecordsCSV,
  exportAttendanceSummaryPDF,
  exportAttendanceSummaryXLSX,
  exportAttendanceSummaryCSV,
} from "../exportUtils";

import type { ManagedShift } from "./shifts-manager/types";

interface AttendanceExportMenuProps {
  activeTab: AttendanceTabKey;
  records: AttendanceRecord[];
  summaries: EmployeeSummaryItem[];
  isFourPunchMode?: boolean;
  shifts?: ManagedShift[];
  disabled?: boolean;
}

type Format = "pdf" | "xlsx" | "csv";

export const AttendanceExportMenu = memo(function AttendanceExportMenu({
  activeTab,
  records,
  summaries,
  isFourPunchMode = false,
  shifts = [],
  disabled = false,
}: AttendanceExportMenuProps) {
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
          else if (fmt === "csv") exportAttendanceSummaryCSV(summaries);
        } else {
          // Default: records / matrix
          if (fmt === "pdf") exportAttendanceRecordsPDF(records, "Time & Attendance Records Report", isFourPunchMode, shifts);
          else if (fmt === "xlsx") await exportAttendanceRecordsXLSX(records, isFourPunchMode, shifts);
          else if (fmt === "csv") exportAttendanceRecordsCSV(records, isFourPunchMode, shifts);
        }
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [activeTab, records, summaries, isFourPunchMode, shifts]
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
    {
      fmt: "csv" as Format,
      label: `CSV ${getScopeLabel()}`,
      ext: ".csv",
      desc: isFourPunchMode ? "Raw 4-punch session attendance CSV dataset" : "Raw comma-separated attendance log file",
      icon: "ri-file-text-line",
      color: "text-blue-600 bg-blue-50 group-hover:bg-blue-100",
    },
  ];

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-sky-400 hover:border-sky-500 bg-white dark:bg-slate-800 hover:bg-sky-50/70 dark:hover:bg-slate-700/70 text-sky-500 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
        title="Export Attendance Records"
      >
        {exporting ? (
          <span className="w-3.5 h-3.5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-cloud-2-line text-base text-sky-500" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50">
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-slate-800 mb-1 flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-gray-400 dark:text-slate-400 uppercase tracking-wider">
              {getScopeLabel()}
            </span>
            <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500">
              {getRecordCount()}
            </span>
          </div>

          <div className="space-y-0.5">
            {exportOptions.map((opt) => (
              <button
                key={opt.fmt}
                type="button"
                onClick={() => handleExport(opt.fmt)}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer group"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 transition-colors ${opt.color}`}
                >
                  <i className={opt.icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-800 group-hover:text-[#253C7D] transition-colors truncate">
                      {opt.label}
                    </span>
                    <span className="text-[10px] font-mono text-gray-400 ml-1">
                      {opt.ext}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-400 font-medium truncate mt-0.5">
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
