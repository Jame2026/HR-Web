import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../types";
import {
  exportSelfPayslipsPDF,
  exportSelfPayslipsXLSX,
  exportSelfPayslipsCSV,
  exportSelfLeavePDF,
  exportSelfLeaveXLSX,
  exportSelfLeaveCSV,
  exportSelfAttendancePDF,
  exportSelfAttendanceXLSX,
  exportSelfAttendanceCSV,
  exportSelfWorkOutsidePDF,
  exportSelfWorkOutsideXLSX,
  exportSelfWorkOutsideCSV,
  exportSelfDailyReportsPDF,
  exportSelfDailyReportsXLSX,
  exportSelfDailyReportsCSV,
  exportSelfBenefitsPDF,
  exportSelfBenefitsXLSX,
  exportSelfBenefitsCSV,
} from "../exportUtils";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { ownAttendance } from "@/features/self-service/api/selfServiceApi";
import { leavesFor } from "@/features/self-service/api/selfServiceApi";

interface SelfServiceExportMenuProps {
  activeTab: string;
  employee: Employee | null;
  disabled?: boolean;
}

type Format = "pdf" | "xlsx" | "csv";

export const SelfServiceExportMenu = memo(function SelfServiceExportMenu({
  activeTab,
  employee,
  disabled = false,
}: SelfServiceExportMenuProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<Format | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const getScopeLabel = () => {
    switch (activeTab) {
      case "payslips":
        return "Payslips History";
      case "leave":
        return "Leave Requests";
      case "attendance":
      case "checkin":
        return "Attendance Records";
      case "work-outside":
        return "Outside Work Tasks";
      case "daily-report":
        return "Daily Work Reports";
      case "benefits":
        return "Benefits Coverage";
      default:
        return "Self-Service Records";
    }
  };

  const scopeLabel = getScopeLabel();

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
      if (!employee?.id) return;
      setExporting(fmt);
      setOpen(false);
      try {
        if (activeTab === "payslips") {
          const { data } = await recordTable("payroll_records")
            .select("id, month, base_salary, bonus, deductions, net_pay, status")
            .eq("employee_id", employee.id)
            .order("month", { ascending: false });
          const list = (data as any[]) || [];
          if (fmt === "pdf") exportSelfPayslipsPDF(list, employee);
          else if (fmt === "xlsx") await exportSelfPayslipsXLSX(list, employee);
          else if (fmt === "csv") exportSelfPayslipsCSV(list, employee);
        } else if (activeTab === "leave") {
          const { data } = await asResult(leavesFor([employee.id]));
          const list = (data as any[]) || [];
          if (fmt === "pdf") exportSelfLeavePDF(list, employee);
          else if (fmt === "xlsx") await exportSelfLeaveXLSX(list, employee);
          else if (fmt === "csv") exportSelfLeaveCSV(list, employee);
        } else if (activeTab === "attendance" || activeTab === "checkin") {
          const { data } = await asResult(ownAttendance());
          const list = (data as any[]) || [];
          if (fmt === "pdf") exportSelfAttendancePDF(list, employee);
          else if (fmt === "xlsx") await exportSelfAttendanceXLSX(list, employee);
          else if (fmt === "csv") exportSelfAttendanceCSV(list, employee);
        } else if (activeTab === "work-outside") {
          const records = await api.get<any[]>(`/working-outside?employeeId=${encodeURIComponent(employee.id)}`);
          const list = records.map((record) => ({ ...record, due_date: record.work_date }));
          if (fmt === "pdf") exportSelfWorkOutsidePDF(list, employee);
          else if (fmt === "xlsx") await exportSelfWorkOutsideXLSX(list, employee);
          else if (fmt === "csv") exportSelfWorkOutsideCSV(list, employee);
        } else if (activeTab === "daily-report") {
          const { data } = await recordTable("work_logs")
            .select("id, log_date, start_time, end_time, activity, notes")
            .eq("employee_id", employee.id)
            .order("log_date", { ascending: false });
          const list = (data as any[]) || [];
          if (fmt === "pdf") exportSelfDailyReportsPDF(list, employee);
          else if (fmt === "xlsx") await exportSelfDailyReportsXLSX(list, employee);
          else if (fmt === "csv") exportSelfDailyReportsCSV(list, employee);
        } else if (activeTab === "benefits") {
          const { data } = await recordTable("benefit_enrollments")
            .select("id, status, created_at, plan_id, benefit_plans(name, type, provider, description, coverage_amount, employee_contribution)")
            .eq("employee_id", employee.id)
            .order("created_at", { ascending: false });
          const list = (data as any[]) || [];
          if (fmt === "pdf") exportSelfBenefitsPDF(list, employee);
          else if (fmt === "xlsx") await exportSelfBenefitsXLSX(list, employee);
          else if (fmt === "csv") exportSelfBenefitsCSV(list, employee);
        }
      } catch (error) {
        console.error("Failed to export self-service records", error);
      } finally {
        setTimeout(() => setExporting(null), 700);
      }
    },
    [activeTab, employee]
  );

  const exportOptions = [
    {
      fmt: "pdf" as Format,
      label: `PDF ${scopeLabel} Report`,
      ext: ".pdf",
      desc: "Print-ready document with employee headers & metrics",
      icon: "ri-file-pdf-line",
      color: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 group-hover:bg-rose-100 dark:group-hover:bg-rose-900/50",
    },
    {
      fmt: "xlsx" as Format,
      label: `Excel ${scopeLabel} Sheet`,
      ext: ".xlsx",
      desc: "Structured spreadsheet workbook for personal records",
      icon: "ri-file-excel-2-line",
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50",
    },
    {
      fmt: "csv" as Format,
      label: `CSV ${scopeLabel} Data`,
      ext: ".csv",
      desc: "Raw comma-separated table export",
      icon: "ri-file-text-line",
      color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50",
    },
  ];

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled || !employee}
        className="inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-white hover:bg-accent text-foreground border border-border px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold transition-all shadow-2xs disabled:opacity-50 cursor-pointer active:scale-98 whitespace-nowrap"
      >
        {exporting ? (
          <span className="w-3.5 h-3.5 border-2 border-slate-900 dark:border-border border-t-transparent dark:border-t-transparent rounded-full animate-spin" />
        ) : (
          <i className="ri-download-2-line text-sm text-foreground" />
        )}
        <span>
          {exporting ? $ui("Exporting...") : (
            <>{$ui("Export")}<span className="hidden sm:inline">{$ui(scopeLabel)}</span>
            </>
          )}
        </span>
        <i className={`ri-arrow-down-s-line text-xs text-muted-foreground transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-white border border-border rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {$ui(scopeLabel)}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{$ui("Personal Record")}</span>
          </div>

          <div className="space-y-1">
            {exportOptions.map((opt) => (
              <button
                key={opt.fmt}
                type="button"
                onClick={() => handleExport(opt.fmt)}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-accent transition-all text-left cursor-pointer group"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 transition-colors shadow-2xs ${opt.color}`}
                >
                  <i className={opt.icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-foreground group-hover:text-primary dark:group-hover:text-sky-400 transition-colors truncate">
                      {$ui(opt.label)}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-muted-foreground shrink-0">
                      {opt.ext}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-normal truncate mt-0.5">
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
