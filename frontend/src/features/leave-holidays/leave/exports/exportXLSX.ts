import type { LeaveRequest } from "../types";
import { LEAVE_TYPE_CONFIG } from "../constants";
import { formatDate } from "../dateUtils";
import { getLeaveEmployeeName, extractReasonAndRemark } from "../utils/leaveDisplayUtils";

const getXLSX = async () => {
  return await import("xlsx");
};

export async function exportLeaveXLSX(
  filteredRequests: LeaveRequest[],
  customFilename?: string
): Promise<boolean> {
  if (filteredRequests.length === 0) {
    return false;
  }

  const data = filteredRequests.map((r, index) => {
    const empName = getLeaveEmployeeName(r.employees);
    const empCode = r.employees?.employee_code || "—";
    const dept = r.employees?.department || "—";
    const branch = (r.employees as any)?.branches?.name || (r.employees as any)?.code_bu || "—";
    const role = r.employees?.role || "—";
    const leaveType = LEAVE_TYPE_CONFIG[r.leave_type]?.label || r.leave_type;
    const submitted = r.created_at ? formatDate(r.created_at.slice(0, 10)) : "—";
    const status = (r.status || "pending").toUpperCase();
    const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

    return {
      "No.": index + 1,
      "Employee ID": empCode,
      "Employee Name": empName,
      Department: dept,
      "Branch / Unit": branch,
      Role: role,
      "Leave Type": leaveType,
      "Start Date": r.start_date,
      "End Date": r.end_date,
      "Duration (Days)": Number(r.days || 1),
      Status: status,
      Reason: cleanReason,
      Remark: cleanRemark,
      "Submitted Date": submitted,
    };
  });

  const XLSX = await getXLSX();
  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 24 },
    { wch: 20 },
    { wch: 22 },
    { wch: 18 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 32 },
    { wch: 22 },
    { wch: 16 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leave Requests");
  const filename = customFilename || `leave_requests_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
  return true;
}
