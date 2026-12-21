import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import type { NssfEmployee } from "../types";

export function exportNssfPDF(employees: NssfEmployee[]): boolean {
  const headers = [
    "No.",
    "Employee ID",
    "NSSF Number",
    "Name (English)",
    "Name (Khmer)",
    "Gender",
    "Date of Birth",
    "Join Date",
    "Basic Salary (USD)",
    "Status",
    "Department",
    "Branch",
  ];
  const rows = employees.map((e, idx) => [
    idx + 1,
    e.id,
    e.nssf_number || "—",
    `${e.last_name} ${e.first_name}`,
    e.kh_name || "—",
    e.gender || "—",
    e.date_of_birth || "—",
    e.join_date || "—",
    e.basic_salary ?? "—",
    e.status || "Active",
    e.department || "—",
    e.branch || "—",
  ]);
  return exportTablePdf({
    title: "NSSF Report",
    headers,
    rows,
    orientation: "landscape",
  });
}
