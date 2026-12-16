import * as XLSX from "xlsx";
import { openPrintWindow, escapeHtml } from "@/lib/printWindow";
import {
  formatLateDuration,
  formatHours,
  isAbsentStatus,
  isLateStatus,
  statusLabel,
  type AnalyticsPayload,
  type AttendanceRecord,
} from "./deriveAnalytics";

const FILE_STEM = "attendance-analytics";

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

export function exportAnalyticsExcel(payload: AnalyticsPayload, caption: string) {
  const summary: Array<[string, string | number]> = [
    ["Range", caption],
    ["Total Employees", payload.kpis.totalEmployees],
    ["Present Today", payload.kpis.presentToday],
    ["Late Arrivals", payload.kpis.lateArrivals],
    ["Absent Employees", payload.kpis.absentEmployees],
    ["Overall Attendance Rate", `${payload.overallRate}%`],
  ];

  const rows = payload.records.map((record) => ({
    Employee: record.employeeName,
    "Employee ID": record.employeeCode,
    Department: record.department,
    Date: record.date,
    "Check In": record.clockIn || "—",
    "Check Out": record.clockOut || "—",
    "Working Hours": formatHours(record.hours),
    "Late Duration": formatLateDuration(record.lateMinutes),
    Status: statusLabel(record.status),
  }));

  const workbook = XLSX.utils.book_new();
  const summarySheet = XLSX.utils.aoa_to_sheet([["Attendance Analytics", caption], [], ...summary]);
  summarySheet["!cols"] = [{ wch: 28 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

  const recordsSheet = XLSX.utils.json_to_sheet(rows);
  recordsSheet["!cols"] = Object.keys(rows[0] ?? {}).map((key) => ({ wch: Math.max(key.length + 2, 12) }));
  XLSX.utils.book_append_sheet(workbook, recordsSheet, "Attendance");

  XLSX.writeFile(workbook, `${FILE_STEM}-${stamp()}.xlsx`);
}

export function exportAnalyticsPDF(payload: AnalyticsPayload, caption: string) {
  const rows = payload.records
    .map((record) => {
      const cells = [
        escapeHtml(record.employeeName),
        escapeHtml(record.employeeCode),
        escapeHtml(record.department),
        escapeHtml(record.clockIn || "—"),
        escapeHtml(record.clockOut || "—"),
        formatHours(record.hours),
        formatLateDuration(record.lateMinutes),
        escapeHtml(statusLabel(record.status)),
      ];
      return `<tr>${cells.map((value) => `<td>${value}</td>`).join("")}</tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html><html><head><title>Attendance Analytics - HRM_OPS</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=Hanuman:wght@400;700&display=swap"><style>
    body{font-family:'DM Sans',Hanuman,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;margin:0;padding:24px;color:#0f172a}
    h1{font-size:20px;font-weight:700;margin:0 0 4px}
    p{font-size:12px;color:#64748b;margin:0 0 16px}
    .kpis{display:flex;gap:12px;margin:0 0 20px;flex-wrap:wrap}
    .kpi{border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;min-width:130px}
    .kpi span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#64748b}
    .kpi strong{font-size:18px}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th{text-align:left;padding:8px 10px;background:#f1f5f9;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#475569;border-bottom:2px solid #cbd5e1}
    td{padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:11px;color:#334155}
    tr:nth-child(even){background:#fafafa}
    .footer{margin-top:20px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:10px;color:#94a3b8;display:flex;justify-content:space-between}
    @media print{body{padding:0}@page{size:landscape;margin:12mm}}
  </style></head><body>
    <h1>HRM_OPS — Attendance Analytics</h1>
    <p>${escapeHtml(caption)} · Generated ${escapeHtml(new Date().toLocaleString("en-US"))} · <strong>${payload.records.length} records</strong></p>
    <div class="kpis">
      <div class="kpi"><span>Total Employees</span><strong>${payload.kpis.totalEmployees}</strong></div>
      <div class="kpi"><span>Present</span><strong>${payload.kpis.presentToday}</strong></div>
      <div class="kpi"><span>Late</span><strong>${payload.kpis.lateArrivals}</strong></div>
      <div class="kpi"><span>Absent</span><strong>${payload.kpis.absentEmployees}</strong></div>
      <div class="kpi"><span>Attendance Rate</span><strong>${payload.overallRate}%</strong></div>
    </div>
    <table>
      <thead><tr><th>Employee</th><th>ID</th><th>Department</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Late</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="footer"><span>HRM_OPS HRMS · Confidential</span><span>${escapeHtml(new Date().toLocaleDateString("en-US"))}</span></div>
  </body></html>`;

  if (!openPrintWindow(html)) window.print();
}

/** Status tint shared by the table and the exceptions list. */
export function recordStatusClass(record: AttendanceRecord): string {
  if (isAbsentStatus(record.status)) return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900";
  if (isLateStatus(record.status)) return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900";
  return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900";
}
