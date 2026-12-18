import type { TimeRequest } from "../types";
import { formatDMY } from "./attendanceExportRowData";
import { fetchTimeRequestSchedule } from "../services/timeRequestService";
import { getShiftDetailsForDate } from "../components/time-requests/timeRequestViewUtils";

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

async function loadScheduleLabels(requests: TimeRequest[]) {
  const dates = requests.map(({ employee_id, date }) => ({
    employeeId: employee_id,
    date: date.slice(0, 10),
    key: `${employee_id}:${date.slice(0, 10)}`,
  }));
  const uniqueDates = [...new Map(dates.map((date) => [date.key, date])).values()];
  const labels = new Map<string, string>();
  const batchSize = 5;
  for (let offset = 0; offset < uniqueDates.length; offset += batchSize) {
    await Promise.all(uniqueDates.slice(offset, offset + batchSize).map(async ({ employeeId, date, key }) => {
      const schedule = await fetchTimeRequestSchedule(employeeId, date).catch(() => null);
      if (schedule?.isOff) {
        labels.set(key, "Day Off");
      } else if (schedule?.startTime && schedule.endTime) {
        const { hours } = getShiftDetailsForDate(date, schedule);
        const hoursLabel = Number.isFinite(hours) ? ` (${hours.toFixed(2)} Hours)` : "";
        labels.set(key, `${schedule.startTime} - ${schedule.endTime}${hoursLabel}`);
      }
    }));
  }
  return dates.map(({ key }) => labels.get(key) ?? "Schedule unavailable");
}

/**
 * Download the supplied requests as Excel rows, including employee and approval details.
 */
export async function exportTimeRequestsXLSX(requests: TimeRequest[]): Promise<boolean> {
  const [XLSX, schedules] = await Promise.all([getXLSX(), loadScheduleLabels(requests)]);
  const data = requests.length > 0
    ? requests.map((r, idx) => {
        const emp = r.employees;
        const approver = r.approvers;
        const { dmy, day } = formatDMY(r.date);

        const empName = emp?.display_name?.trim() || emp?.full_name?.trim() || `${emp?.first_name || ""} ${emp?.last_name || ""}`.trim() || r.requester_name || "Employee";
        const approverName = approver?.display_name?.trim() || approver?.full_name?.trim() || `${approver?.first_name || ""} ${approver?.last_name || ""}`.trim() || (r.approver_id ? "Supervisor" : "Unassigned");

        const bName = Array.isArray(emp?.branches)
          ? emp?.branches[0]?.name
          : (r.branches?.name || emp?.branches?.name || r.work_locations?.name || "");

        let statusText = "Pending";
        if (r.status === "approved") statusText = "Approved";
        else if (r.status === "record") statusText = "Recorded";
        else if (r.status === "rejected") statusText = "Rejected";
        else if (r.status === "voided") statusText = "Voided";
        else if (r.status === "cancelled") statusText = "Cancelled";

        let requestTypeLabel = "Both (In & Out)";
        if (r.request_type === "in") requestTypeLabel = "Clock In";
        else if (r.request_type === "out") requestTypeLabel = "Clock Out";

        const punchIn = r.requested_time_in?.split("T").at(-1)?.slice(0, 5) || "N/A";
        const punchOut = r.requested_time_out?.split("T").at(-1)?.slice(0, 5) || "N/A";

        const reqDate = formatTimestampDMY(r.created_at);
        const processedDate = r.approved_at
          ? formatTimestampDMY(r.approved_at)
          : (r.status === "pending" ? "Awaiting Supervisor" : "—");

        return {
          "No.": idx + 1,
          "Employee Code": emp?.employee_code || "—",
          "Employee Name": empName,
          "Division": emp?.division || "—",
          "Department": emp?.department || "—",
          "Position": emp?.position || emp?.role || "Staff",
          "Branch / Location": bName || "Main Office",
          "Adjustment Date": dmy,
          "Day": day,
          "Request Type": requestTypeLabel,
          "Schedules": schedules[idx],
          "Original Clock In-Out": "N/A - N/A",
          "New Clock In-Out": `${punchIn} - ${punchOut}`,
          "Remark": r.remark || "—",
          "Supervisor (Approver)": approverName,
          "Status": statusText,
          "Date Requested": reqDate,
          "Action Date": processedDate,
          "Reason": r.rejection_reason || "—",
        };
      })
    : [
        {
          "No.": "—",
          "Employee Code": "—",
          "Employee Name": "No time requests found",
          "Division": "—",
          "Department": "—",
          "Position": "—",
          "Branch / Location": "—",
          "Adjustment Date": "—",
          "Day": "—",
          "Request Type": "—",
          "Schedules": "—",
          "Original Clock In-Out": "—",
          "New Clock In-Out": "—",
          "Remark": "—",
          "Supervisor (Approver)": "—",
          "Status": "—",
          "Date Requested": "—",
          "Action Date": "—",
          "Reason": "—",
        },
      ];

  const ws = XLSX.utils.json_to_sheet(data);

  ws["!cols"] = [
    { wch: 6 },  // No.
    { wch: 15 }, // Employee Code
    { wch: 24 }, // Employee Name
    { wch: 20 }, // Division
    { wch: 18 }, // Department
    { wch: 18 }, // Position
    { wch: 20 }, // Branch / Location
    { wch: 16 }, // Adjustment Date
    { wch: 8 },  // Day
    { wch: 16 }, // Request Type
    { wch: 32 }, // Schedules
    { wch: 24 }, // Original Clock In-Out
    { wch: 22 }, // New Clock In-Out
    { wch: 26 }, // Remark
    { wch: 22 }, // Supervisor
    { wch: 14 }, // Status
    { wch: 16 }, // Date Requested
    { wch: 22 }, // Action Date
    { wch: 26 }, // Reason
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Time Requests");
  XLSX.writeFile(wb, `time_requests_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}
