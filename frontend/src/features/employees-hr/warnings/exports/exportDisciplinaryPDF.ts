import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { DisciplinaryRecord } from "../types";

export function exportDisciplinaryPDF(records: DisciplinaryRecord[]): boolean {
  const headers = [
    "No.",
    "Employee ID",
    "Employee",
    "Department",
    "Warning Title",
    "Warning Type",
    "Severity",
    "Status",
    "Warning Date",
    "Action to Take",
    "Remark",
  ];
  const rows = records.map((r, i) => [
    i + 1,
    r.employees?.employee_id || r.employee_id?.slice(0, 8) || "—",
    r.employees ? formatKhmerFullName(r.employees) : "Unknown Employee",
    r.employees?.department || "—",
    r.title,
    r.warning_type || r.type,
    (r.severity || "low").toUpperCase(),
    (r.status || "open").toUpperCase(),
    r.warning_date || r.incident_date || "—",
    r.action_to_take || r.action_taken || "—",
    r.remark || r.notes || "—",
  ]);
  return exportTablePdf({
    title: "Warnings & Disciplinary Report",
    headers,
    rows,
    orientation: "landscape",
  });
}
