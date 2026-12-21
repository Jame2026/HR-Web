import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { COMPLAINT_STATUS_CONFIG, COMPLAINT_TYPE_CONFIG } from "../constants";
import type { ComplaintSuggestion } from "../types";

export function exportComplaintsPDF(records: ComplaintSuggestion[]): boolean {
  const headers = [
    "No.",
    "Date",
    "Category",
    "Target To",
    "Employee",
    "Subject",
    "Details",
    "Suggestion",
    "Status",
    "Remark",
  ];
  const rows = records.map((r, i) => [
    i + 1,
    r.entry_date,
    COMPLAINT_TYPE_CONFIG[r.type]?.label ?? r.type,
    r.target_to,
    r.employees ? formatKhmerFullName(r.employees) : "General",
    r.subject,
    r.details,
    r.suggestion ?? "—",
    COMPLAINT_STATUS_CONFIG[r.status]?.label ?? r.status,
    r.remark ?? "—",
  ]);
  return exportTablePdf({
    title: "Complaints & Suggestions Report",
    headers,
    rows,
    orientation: "landscape",
  });
}
