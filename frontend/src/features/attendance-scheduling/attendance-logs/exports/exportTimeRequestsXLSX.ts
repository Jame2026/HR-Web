import type { TimeRequest } from "../types";
import { formatDMY } from "./attendanceExportRowData";
import { formatBiometricId } from "@/lib/biometricUtils";

/**
 * Load the spreadsheet library only when exporting.
 */
const getXLSX = async () => {
  return await import("xlsx");
};

/**
 * Format export dates as DD/MM/YYYY; retain invalid input for troubleshooting.
 */
function formatTimestampDMY(ts?: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

/**
 * Download the supplied requests as Excel rows, including employee and approval details.
 */
export async function exportTimeRequestsXLSX(requests: TimeRequest[]): Promise<boolean> {
  const data = requests.length > 0
    ? requests.map((r, idx) => {
        const emp = r.employees;
        const approver = r.approvers;
        const { dmy, day } = formatDMY(r.date);

        const empName = emp?.display_name?.trim() || emp?.full_name?.trim() || `${emp?.first_name || ""} ${emp?.last_name || ""}`.trim() || r.requester_name || "Employee";
        const approverName = approver?.display_name?.trim() || approver?.full_name?.trim() || `${approver?.first_name || ""} ${approver?.last_name || ""}`.trim() || (r.approver_id ? "Supervisor" : "Unassigned");

        const rawBio = emp?.biometric_user_id || emp?.employee_code;
        const bName = Array.isArray(emp?.branches)
          ? emp?.branches[0]?.name
          : (r.branches?.name || emp?.branches?.name || r.work_locations?.name || "");
        const bioId = formatBiometricId(rawBio, bName) || "—";

        let statusText = "Pending";
        if (r.status === "approved") statusText = "Approved";
        else if (r.status === "record") statusText = "Record";
        else if (r.status === "rejected") statusText = "Rejected";
        else if (r.status === "cancelled") statusText = "Cancelled";

        let requestTypeLabel = "Both (In & Out)";
        if (r.request_type === "in") requestTypeLabel = "Clock In";
        else if (r.request_type === "out") requestTypeLabel = "Clock Out";

        const punchIn = r.requested_time_in ? r.requested_time_in.slice(0, 5) : "—";
        const punchOut = r.requested_time_out ? r.requested_time_out.slice(0, 5) : "—";

        const reqDate = formatTimestampDMY(r.created_at);
        const processedDate = r.approved_at
          ? formatTimestampDMY(r.approved_at)
          : (r.status === "pending" ? "Awaiting Supervisor" : "—");

        return {
          "No.": idx + 1,
          "Employee Code": emp?.employee_code || "—",
          "Employee Name": empName,
          "Biometric ID": bioId,
          "Department": emp?.department || "—",
          "Position": emp?.position || emp?.role || "Staff",
          "Branch / Location": bName || "Main Office",
          "Adjustment Date": dmy,
          "Day": day,
          "Request Type": requestTypeLabel,
          "Requested Punch In": punchIn,
          "Requested Punch Out": punchOut,
          "Reason": r.reason || "—",
          "Remark": r.remark || "—",
          "Supervisor (Approver)": approverName,
          "Status": statusText,
          "Date Requested": reqDate,
          "Approval / Action Date": processedDate,
          "Rejection Reason": r.rejection_reason || "—",
        };
      })
    : [
        {
          "No.": "—",
          "Employee Code": "—",
          "Employee Name": "No time requests found",
          "Biometric ID": "—",
          "Department": "—",
          "Position": "—",
          "Branch / Location": "—",
          "Adjustment Date": "—",
          "Day": "—",
          "Request Type": "—",
          "Requested Punch In": "—",
          "Requested Punch Out": "—",
          "Reason": "—",
          "Remark": "—",
          "Supervisor (Approver)": "—",
          "Status": "—",
          "Date Requested": "—",
          "Approval / Action Date": "—",
          "Rejection Reason": "—",
        },
      ];

  const XLSX = await getXLSX();
  const ws = XLSX.utils.json_to_sheet(data);

  ws["!cols"] = [
    { wch: 6 },  // No.
    { wch: 15 }, // Employee Code
    { wch: 24 }, // Employee Name
    { wch: 14 }, // Biometric ID
    { wch: 18 }, // Department
    { wch: 18 }, // Position
    { wch: 20 }, // Branch / Location
    { wch: 16 }, // Adjustment Date
    { wch: 8 },  // Day
    { wch: 16 }, // Request Type
    { wch: 20 }, // Requested Punch In
    { wch: 20 }, // Requested Punch Out
    { wch: 30 }, // Reason
    { wch: 26 }, // Remark
    { wch: 22 }, // Supervisor
    { wch: 14 }, // Status
    { wch: 16 }, // Date Requested
    { wch: 22 }, // Approval / Action Date
    { wch: 26 }, // Rejection Reason
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Time Requests");
  XLSX.writeFile(wb, `time_requests_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}
