import { exportTablePdf } from "@/shared/lib/exportTablePdf";
import type { TimeRequest } from "../types";
import { loadScheduleLabels, timeRequestReportRows } from "./exportTimeRequestsXLSX";

export async function exportTimeRequestsPDF(requests: TimeRequest[]): Promise<boolean> {
  const schedules = await loadScheduleLabels(requests);
  const matrix = timeRequestReportRows(requests, schedules);
  const [headers = [], ...rows] = matrix;
  // Keep compact core columns for readable A4 landscape printouts
  const maxCols = 14;
  return exportTablePdf({
    title: "Time Requests Report",
    headers: headers.slice(0, maxCols).map(String),
    rows: rows.map((row) => row.slice(0, maxCols)),
    orientation: "landscape",
  });
}
