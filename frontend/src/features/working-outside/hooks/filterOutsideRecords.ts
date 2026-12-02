import type { MissionRecord } from "../types";
import type { MissionDateRange } from "@/features/missions";

const acceptedStatuses = new Map<string, string[]>([
  ["approved", ["in_progress", "approved", "completed", "done"]],
  ["pending", ["blocked", "pending"]],
  ["rejected", ["rejected", "cancelled"]],
  ["voided", ["voided", "cancelled"]],
]);

function matchesStatus(record: MissionRecord, selectedStatus: string) {
  const status = (record.status || "").toLowerCase();
  const workStatus = (record.work_status || "").toLowerCase();
  if (selectedStatus === "checked_in" || selectedStatus === "checked_out") return workStatus === selectedStatus;
  const accepted = acceptedStatuses.get(selectedStatus);
  return !accepted || accepted.includes(status) || (selectedStatus === "approved" && ["checked_in", "checked_out"].includes(workStatus));
}

function matchesDate(record: MissionRecord, range: MissionDateRange) {
  if (!range.start && !range.end) return true;
  const date = record.work_date || record.work_checked_in_at || record.from_date || record.created_at;
  if (!date) return false;
  const day = date.includes("T") ? date.split("T")[0] : date;
  return (!range.start || day >= range.start) && (!range.end || day <= range.end);
}

function matchesSearch(record: MissionRecord, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const employee = record.employees;
  return [
    `${employee?.first_name || ""} ${employee?.last_name || ""} ${employee?.display_name || ""}`,
    employee?.employee_code || "", employee?.position || employee?.role || "",
    employee?.division || "", employee?.department || "", record.title || "",
    record.work_address || record.work_check_out_address || "",
  ].some((value) => value.toLowerCase().includes(q));
}

function matchesPeriod(record: MissionRecord, filter: string) {
  return !["daily", "hourly", "half_day"].includes(filter) ||
    record.mission_for === filter || (filter === "daily" && !record.mission_for);
}

export function filterOutsideRecords(scopedRecords: MissionRecord[], selectedType: string, selectedFilter: string, selectedStatus: string, dateRange: MissionDateRange, searchQuery: string) {
  return scopedRecords.filter((record) =>
    (!selectedType || (record.work_type || record.mission_type || "Outside Work").trim() === selectedType) &&
    matchesPeriod(record, selectedFilter) && matchesStatus(record, selectedStatus) &&
    matchesDate(record, dateRange) && matchesSearch(record, searchQuery)
  );
}
