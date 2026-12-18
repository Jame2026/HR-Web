import type { TimeRequest } from "../types";
import { formatDMY } from "./attendanceExportRowData";
import { fetchTimeRequestSchedule } from "../services/timeRequestService";
import { approverCells, type ExportReviewer } from "@/shared/lib/approvalExport";
import { getShiftDetailsForDate, originalPunchLabel } from "../components/time-requests/timeRequestViewUtils";

/**
 * Load the spreadsheet library only when exporting.
 */
const getXLSX = async () => {
  return await import("xlsx");
};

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

const reviewHeaders = ["Status", "Date Requested", "Action Date", "Reason"];
const headers = [
  "No.", "Employee Code", "Employee Name", "Division", "Department", "Position", "Branch / Location",
  "Adjustment Date", "Day", "Request Type", "Schedules", "Original Clock In-Out", "New Clock In-Out", "Remark",
  "Supervisor (Approver)", ...reviewHeaders, "Head of Department (Approver)", ...reviewHeaders,
  "CC", ...reviewHeaders,
];

function roleCells(name: string | null | undefined, reviews: ExportReviewer[] = []) {
  if (!reviews.length) {
    return name?.trim() ? [name.trim(), "Not requested", "-", "-", ""] : ["", "", "", "", ""];
  }
  const cells = approverCells(reviews);
  const reasons = reviews.map(review => ["Approved", "Rejected", "Voided"].includes(review.status) ? review.reason || "" : "");
  cells[4] = reasons.some(Boolean) ? reasons.join("\n") : "";
  return cells;
}

// Older direct approvals have no flow snapshot. A CC remark alone cannot override an assigned reviewer.
function legacyCcApproval(request: TimeRequest) {
  const actor = request.approved_by;
  return request.status === "approved" && actor && request.approver_id &&
    actor !== request.approver_id && actor !== request.employees?.reports_to &&
    actor !== request.employees?.head_of_department_id &&
    /^CC\s+Approve(?:d)?$/i.test(request.decision_remark?.trim() ?? "");
}

function reviewerColumns(request: TimeRequest) {
  const reviews = request.export_approvals;
  if (request.approval_instance_id || reviews) {
    const decidedByCc = reviews?.cc?.some(review => review.status === "Approved" || review.status === "Rejected");
    function approverColumns(steps?: ExportReviewer[]) {
      if (decidedByCc && !steps?.length) return ["", "Skipped", "", "", ""];
      return roleCells(null, steps);
    }
    return [
      ...approverColumns(reviews?.supervisor),
      ...approverColumns(reviews?.department_head),
      ...roleCells(null, reviews?.cc),
    ];
  }
  const supervisor = request.supervisor_name || request.employees?.line_manager;
  const departmentHead = request.department_head_name || request.employees?.head_of_department;
  if (legacyCcApproval(request)) {
    return [
      supervisor || "", "Skipped", "", "", "",
      departmentHead || "", "Skipped", "", "", "",
      ...roleCells(null, [{
        name: request.approved_by_name || "—", status: "Approved", requestedAt: request.created_at,
        actionAt: request.approved_at ?? undefined, reason: request.decision_remark ?? undefined,
      }]),
    ];
  }
  const head = request.direct_approver_role === "department_head" || (!request.direct_approver_role &&
    request.approver_id && request.approver_id !== request.employees?.reports_to &&
    request.approver_id === request.employees?.head_of_department_id);
  const approver = request.approvers;
  const name = request.approved_by_name || approver?.display_name || approver?.full_name ||
    [approver?.first_name, approver?.last_name].filter(Boolean).join(" ") || (head ? departmentHead : supervisor) || "—";
  const status = { pending: "Pending", approved: "Approved", rejected: "Rejected", cancelled: "Cancelled", voided: "Voided", record: "Recorded" }[request.status];
  const directName = request.status === "record" ? "Recorded directly" : name;
  const cells = roleCells(directName, [{
    name: directName, status, requestedAt: request.created_at, actionAt: request.approved_at ?? undefined,
    reason: request.decision_remark || request.rejection_reason || undefined,
  }]);
  const direct = head ? [...roleCells(supervisor), ...cells] : [...cells, ...roleCells(departmentHead)];
  return [...direct, ...roleCells(null)];
}

export function timeRequestReportRows(requests: TimeRequest[], schedules: string[]) {
  return [headers, ...requests.map((request, index) => {
    const employee = request.employees;
    const { dmy, day } = formatDMY(request.date);
    const name = employee?.display_name?.trim() || employee?.full_name?.trim() ||
      [employee?.first_name, employee?.last_name].filter(Boolean).join(" ") || request.requester_name || "—";
    const punch = (value?: string | null) => value?.split("T").at(-1)?.slice(0, 5) || "N/A";
    return [
      index + 1, employee?.employee_code || "—", name, employee?.division || "—", employee?.department || "—",
      employee?.position || "—", request.branches?.name || request.work_locations?.name || employee?.site || "—",
      dmy, day, { in: "Clock In", out: "Clock Out", both: "Both (In & Out)" }[request.request_type], schedules[index],
      originalPunchLabel(request), `${punch(request.requested_time_in)} - ${punch(request.requested_time_out)}`,
      request.remark || request.reason || "—", ...reviewerColumns(request),
    ];
  })];
}

export async function exportTimeRequestsXLSX(requests: TimeRequest[]): Promise<boolean> {
  const [XLSX, schedules] = await Promise.all([getXLSX(), loadScheduleLabels(requests)]);
  const ws = XLSX.utils.aoa_to_sheet(timeRequestReportRows(requests, schedules));
  const widths = [8, 19, 26, 22, 36, 28, 36, 20, 9, 19, 34, 26, 24, 38, 28, 18, 19, 17, 32, 36, 18, 19, 17, 32, 28, 22, 19, 17, 32];
  for (const row of ws.data) {
    row.forEach((value, column) => {
      for (const line of String(value ?? "").split("\n")) {
        const width = Math.ceil(line.length * 1.2) + 3;
        widths[column] = Math.max(widths[column], Math.min(width, 55));
      }
    });
  }
  ws["!cols"] = widths.map(wch => ({ wch }));
  ws["!wrapText"] = true;
  ws["!autoRowHeight"] = true;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Time Requests");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(new Date());
  XLSX.writeFile(wb, `time_requests_${today}.xlsx`);
  return true;
}
