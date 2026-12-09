import type { MissionRecord } from "../types";

function matchesSearch(record: MissionRecord, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const employee = record.employees;
  return [
    `${employee?.first_name || ""} ${employee?.last_name || ""} ${employee?.display_name || ""}`,
    employee?.employee_code || "",
    employee?.position || employee?.role || "",
    employee?.division || "",
    employee?.department || "",
    record.title || "",
    record.work_address || record.work_check_out_address || "",
  ].some((value) => value.toLowerCase().includes(q));
}

export function filterOutsideRecords(scopedRecords: MissionRecord[], searchQuery: string) {
  return scopedRecords.filter((record) => matchesSearch(record, searchQuery));
}
