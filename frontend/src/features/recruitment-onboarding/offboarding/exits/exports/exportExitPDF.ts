import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { EXIT_TYPE_CONFIG, REASON_TYPE_CONFIG } from "../constants";
import type { EmployeeExit } from "../types";

export function exportExitPDF(exits: EmployeeExit[]): boolean {
  const headers = [
    "No.",
    "Employee Name",
    "Department",
    "Role",
    "Exit Type",
    "Last Working Day",
    "Reason Type",
    "Reason Description",
    "Recorded By",
    "Created At",
  ];
  const rows = exits.map((ex, i) => [
    i + 1,
    formatKhmerFullName(ex.employees),
    ex.employees?.department ?? "—",
    ex.employees?.role ?? "—",
    EXIT_TYPE_CONFIG[ex.exit_type]?.label ?? ex.exit_type,
    ex.last_working_day,
    REASON_TYPE_CONFIG[ex.reason_type]?.label ?? ex.reason_type,
    ex.reason_description ?? "—",
    ex.recorded_by ?? "—",
    ex.created_at.slice(0, 10),
  ]);
  return exportTablePdf({
    title: "Exit Records Report",
    headers,
    rows,
    orientation: "landscape",
  });
}
