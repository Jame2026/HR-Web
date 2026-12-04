import type { AttendanceRecord, Employee, WorkLocation } from "../types";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import { api } from "@/shared/lib/apiClient";

interface Params {
  handleTabChange: (tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts") => void;
  filters: any;
  data: {
    employees: Employee[];
    records: AttendanceRecord[];
    workLocations: WorkLocation[];
    setRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  };
  shifts: ManagedShift[];
}

/** `GET /attendance/time-log` returns raw ISO timestamps; the rest of the UI expects plain date/time strings. */
const dateOnly = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : value;
};

const timeOfDay = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const match = /(\d{2}:\d{2}:\d{2})/.exec(value);
  return match ? match[1] : value;
};

export function useAttendanceLogNavigation({ handleTabChange, filters, data, shifts }: Params) {
  return async (target: any) => {
    handleTabChange("attendance");
    filters.setViewMode("table");
    filters.setSearchQuery(target.employeeCode || target.empName);
    filters.setFilterDatePreset("single_date");
    filters.setSingleDate(target.dateString);
    filters.setFromDate(target.dateString);
    filters.setToDate(target.dateString);
    filters.setFilterStatus("all");
    filters.setFilterDepartment("all");
    filters.setFilterWorkLocation("all");
    filters.setFilterEmployeeId("all");
    filters.setPage(1);

    const alreadyLoaded = data.records.some(
      (r) => r.employee_id === target.empId && dateOnly(r.date) === target.dateString
    );
    if (alreadyLoaded) return;

    // The matrix only carries a punch summary, so re-read the authoritative record
    // rather than inventing one. A fabricated row shows "No punch recorded / ABSENT"
    // even when the employee did check in.
    const fresh = await api
      .get<any>(`/attendance/time-log?employeeId=${encodeURIComponent(target.empId)}&date=${encodeURIComponent(target.dateString)}`)
      .catch(() => null);
    if (!fresh) return;

    const foundEmp = data.employees.find((e) => e.id === target.empId);
    const workLocation = fresh.work_location_id
      ? data.workLocations.find((wl) => wl.id === fresh.work_location_id) || null
      : null;
    const shiftCode = fresh.shift_id
      ? shifts.find((s) => s.id === fresh.shift_id)?.code || target.currentCode
      : target.currentCode;

    const record = {
      ...fresh,
      date: dateOnly(fresh.date),
      clock_in: timeOfDay(fresh.clock_in),
      clock_out: timeOfDay(fresh.clock_out),
      break_out: timeOfDay(fresh.break_out),
      break_in: timeOfDay(fresh.break_in),
      notes: fresh.notes ?? null,
      shift_code: shiftCode,
      employees: foundEmp,
      work_location: workLocation,
    } as AttendanceRecord;

    data.setRecords((prev) => {
      const exists = prev.some((r) => r.employee_id === record.employee_id && dateOnly(r.date) === record.date);
      return exists ? prev : [record, ...prev];
    });
  };
}
