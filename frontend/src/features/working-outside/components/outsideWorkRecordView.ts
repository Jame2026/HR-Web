import type { MissionRecord } from "../types";
import { formatDateDDMMYYYY, formatTime, formatDuration } from "../utils";

export type OutsideWorkStatus = "done" | "in_progress" | "pending";

export function describeOutsideWorkRecord(record: MissionRecord) {
  const dateRaw = record.work_checked_in_at || record.from_date || record.created_at;
  const { date, weekday } = formatDateDDMMYYYY(dateRaw);
  const isCheckedOut = record.work_status === "checked_out" || record.status === "done";
  const isCheckedIn = record.work_status === "checked_in";
  const status: OutsideWorkStatus = isCheckedOut ? "done" : isCheckedIn ? "in_progress" : "pending";

  const emp = record.employees;
  const empName =
    emp?.display_name?.trim() ||
    (emp?.first_name || emp?.last_name ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "") ||
    emp?.full_name?.trim() ||
    "—";
  const initials = (
    emp?.first_name && emp?.last_name ? `${emp.first_name[0]}${emp.last_name[0]}` : empName.slice(0, 2)
  ).toUpperCase();

  return {
    date,
    weekday,
    checkInTime: formatTime(record.work_checked_in_at),
    checkOutTime: formatTime(record.work_checked_out_at),
    duration: formatDuration(record.work_checked_in_at, record.work_checked_out_at),
    status,
    isCheckedIn,
    empName,
    initials,
    empCode: emp?.employee_code || "",
    avatarUrl: emp?.avatar_url || "",
    position: emp?.position || emp?.role || "—",
    division: emp?.division || "—",
    department: emp?.department || "—",
  };
}
