import type { LeaveExportApprovalEntry, LeaveExportApprovalTrail, LeaveRequest } from "../types";
import { LEAVE_TYPE_CONFIG } from "../constants";
import { getLeaveEmployeeName, extractReasonAndRemark } from "../utils/leaveDisplayUtils";

const getXLSX = async () => {
  return await import("xlsx");
};

const LEAVE_EXPORT_HEADERS = [
  "No.",
  "Employee Code",
  "Employee Name",
  "Division",
  "Department",
  "Business Unit",
  "Position",
  "Leave Type",
  "Start Date",
  "End Date",
  "Duration (Days)",
  "Status",
  "Reason",
  "Remark",
  "Submitted Date",
  "Supervisor (Approver)",
  "Status",
  "Date Requested",
  "Action Date",
  "Reason",
  "Head of Department (Approver)",
  "Status",
  "Date Requested",
  "Action Date",
  "Reason",
  "CC",
  "Status",
  "Date Requested",
  "Action Date",
  "Reason",
];

const LEAVE_EXPORT_COL_WIDTHS = [
  { wch: 6 },
  { wch: 16 },
  { wch: 24 },
  { wch: 22 },
  { wch: 26 },
  { wch: 26 },
  { wch: 24 },
  { wch: 20 },
  { wch: 14 },
  { wch: 14 },
  { wch: 16 },
  { wch: 14 },
  { wch: 32 },
  { wch: 22 },
  { wch: 16 },
  { wch: 24 },
  { wch: 14 },
  { wch: 16 },
  { wch: 16 },
  { wch: 26 },
  { wch: 28 },
  { wch: 14 },
  { wch: 16 },
  { wch: 16 },
  { wch: 26 },
  { wch: 22 },
  { wch: 14 },
  { wch: 16 },
  { wch: 16 },
  { wch: 26 },
];

function formatDateParts(value: string | null | undefined, separator: "-" | "/"): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) return `${match[3]}${separator}${match[2]}${separator}${match[1]}`;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  return `${day}${separator}${month}${separator}${parsed.getFullYear()}`;
}

function formatApprovalCells(entry: LeaveExportApprovalEntry | undefined): string[] {
  if (!entry) return ["", "", "", "", ""];
  return [
    entry.name || "",
    entry.status || "",
    formatDateParts(entry.requestedDate, "/"),
    entry.actionDate ? formatDateParts(entry.actionDate, "/") : "-",
    entry.reason || "",
  ];
}

export async function exportLeaveXLSX(
  filteredRequests: LeaveRequest[],
  customFilename?: string,
  approvalsByLeaveId: Record<string, LeaveExportApprovalTrail> = {}
): Promise<boolean> {
  if (filteredRequests.length === 0) {
    return false;
  }

  const rows: Array<Array<string | number>> = [];

  filteredRequests.forEach((r, index) => {
    const empName = getLeaveEmployeeName(r.employees);
    const empCode = r.employees?.employee_code || "";
    const division = r.employees?.division || "";
    const dept = r.employees?.department || "";
    const branch = r.employees?.branches?.name || r.employees?.code_bu || "";
    const position = r.employees?.position || r.employees?.role || "";
    const leaveType = LEAVE_TYPE_CONFIG[r.leave_type]?.label || r.leave_type;
    const submitted = formatDateParts(r.created_at, "/");
    const status = (r.status || "pending").toUpperCase();
    const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

    const trail = approvalsByLeaveId[r.id];
    const supervisors = trail?.supervisor ?? [];
    const departmentHeads = trail?.departmentHead ?? [];
    const ccs = trail?.cc ?? [];
    const rowCount = Math.max(1, supervisors.length, departmentHeads.length, ccs.length);

    for (let i = 0; i < rowCount; i += 1) {
      const identityCells: Array<string | number> =
        i === 0
          ? [
              index + 1,
              empCode,
              empName,
              division,
              dept,
              branch,
              position,
              leaveType,
              formatDateParts(r.start_date, "-"),
              formatDateParts(r.end_date, "-"),
              Number(r.days || 1),
              status,
              cleanReason,
              cleanRemark,
              submitted,
            ]
          : ["", "", "", "", "", "", "", "", "", "", "", "", "", "", ""];

      rows.push([
        ...identityCells,
        ...formatApprovalCells(supervisors[i]),
        ...formatApprovalCells(departmentHeads[i]),
        ...formatApprovalCells(ccs[i]),
      ]);
    }
  });

  const XLSX = await getXLSX();
  const ws = XLSX.utils.aoa_to_sheet([LEAVE_EXPORT_HEADERS, ...rows]);
  ws["!cols"] = LEAVE_EXPORT_COL_WIDTHS;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leave Requests");
  const filename = customFilename || `leave_requests_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
  return true;
}
