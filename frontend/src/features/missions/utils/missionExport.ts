import { utils } from "@/lib/xlsx";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { MissionExportReviewer, MissionRecord } from "../types";

const reviewHeaders = ["Status", "Date Requested", "Action Date", "Reason"];
const headers = [
  "No.", "Employee Code", "Employee Name", "Division", "Department", "Position", "Branch / Location",
  "From Date", "To Date", "Duration", "Mission Subject",
  "Supervisor (Approver)", ...reviewHeaders,
  "Head of Department (Approver)", ...reviewHeaders,
];

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
});

export function missionExportFilename(now = new Date()) {
  return `missions_${dateFormatter.format(now).replaceAll("/", "-")}.xlsx`;
}

function reportDate(value?: string) {
  const date = value && new Date(value);
  return date && Number.isFinite(date.getTime()) ? dateFormatter.format(date) : "-";
}

function missionDate(value?: string | null) {
  const date = value && new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return date && Number.isFinite(date.getTime()) ? date : "-";
}

function approverCells(reviewers: MissionExportReviewer[] = []) {
  return [
    reviewers.map(reviewer => reviewer.name),
    reviewers.map(reviewer => reviewer.status),
    reviewers.map(reviewer => reportDate(reviewer.requestedAt)),
    reviewers.map(reviewer => reportDate(reviewer.actionAt)),
    reviewers.map(reviewer => reviewer.reason || "-"),
  ].map(values => values.join("\n") || "-");
}

export function buildMissionExport(missions: readonly MissionRecord[], approvalRows: readonly MissionRecord[]) {
  const approvals = new Map(approvalRows.map(mission => [mission.id, mission.export_approvals]));
  const rows = missions.map((mission, index) => {
    const employee = mission.employees;
    const approval = approvals.get(mission.id);
    const from = mission.from_date || mission.due_date;
    return [
      index + 1,
      employee?.employee_code || "-",
      formatKhmerFullName(employee),
      employee?.division || "—",
      employee?.department || "—",
      employee?.position || "—",
      employee?.bu_full_name || employee?.branches?.name || employee?.site || "—",
      missionDate(from),
      missionDate(mission.to_date || from),
      mission.mission_for || "daily",
      mission.title || mission.description || "-",
      ...approverCells(approval?.supervisor),
      ...approverCells(approval?.department_head),
    ];
  });
  const sheet = utils.aoa_to_sheet([headers, ...rows]);
  sheet["!cols"] = [8, 15, 23, 18, 22, 36, 30, 12, 12, 11, 32, 23, 14, 16, 14, 20, 31, 14, 16, 14, 20]
    .map(wch => ({ wch }));
  sheet["!wrapText"] = true;
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, "Missions");
  return book;
}
