import { approvalColumns, approvalHeaders, formatApprovalSheet } from "@/shared/lib/approvalExport";
import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import { utils } from "@/lib/xlsx";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { MissionRecord } from "../types";

const headers = [
  "No.", "Employee Code", "Employee Name", "Division", "Department", "Position", "Branch / Location",
  "From Date", "To Date", "Duration", "Mission Subject",
  ...approvalHeaders,
];

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
});

export function missionExportFilename(now = new Date()) {
  return `missions_${dateFormatter.format(now).replaceAll("/", "-")}.xlsx`;
}

function missionDate(value?: string | null) {
  const date = value && new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return date && Number.isFinite(date.getTime()) ? date : "-";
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
      ...approvalColumns(approval),
    ];
  });
  const sheet = utils.aoa_to_sheet([headers, ...rows]);
  formatApprovalSheet(sheet, [8, 19, 26, 22, 36, 28, 36, 16, 16, 15, 38]);
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, "Missions");
  return book;
}

export function exportMissionsPDF(missions: readonly MissionRecord[]): boolean {
  const coreHeaders = [
    "No.", "Employee Code", "Employee Name", "Division", "Department",
    "Position", "Branch / Location", "From Date", "To Date", "Duration", "Mission Subject",
  ];
  const rows = missions.map((mission, index) => {
    const employee = mission.employees;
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
    ];
  });
  return exportTablePdf({
    title: "Missions Report",
    headers: coreHeaders,
    rows,
    orientation: "landscape",
  });
}
