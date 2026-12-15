import { useCallback, useEffect, useMemo, useState } from "react";
import type { AttendanceRecord, Employee } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { fetchTimeRequestSchedule } from "../../services/timeRequestService";
import { getShiftDetailsForDate, matchesBrowseFilter, type TimeRequestSchedule } from "./timeRequestViewUtils";
import { enumerateBrowseDates } from "./timeRequestBrowseDates";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDMY } from "../../exports";
import type { useTimeRequestBrowseState } from "./useTimeRequestBrowseState";

type BrowseState = ReturnType<typeof useTimeRequestBrowseState>;
interface Props {
  selectedEmployeeId: string; browseCurrentDate: string; browseEndDate: string; browseModalOpen: boolean; browseFilters: BrowseState["browseFilters"];
  hasActiveBrowseFilters: boolean; isSelfRequest: boolean; currentEmployee: Employee | null;
  selectedEmployee: Employee | null; employees: Employee[]; allRecords: AttendanceRecord[]; browseSearchQuery: string;
}

/**
 * Build attendance rows only after the schedule matches the selected employee and date.
 */
export function useTimeRequestBrowseData({ selectedEmployeeId, browseCurrentDate, browseEndDate, browseModalOpen, browseFilters, hasActiveBrowseFilters, isSelfRequest, currentEmployee, selectedEmployee, employees, allRecords, browseSearchQuery }: Readonly<Props>) {
  const dates = useMemo(() => enumerateBrowseDates(browseCurrentDate, browseEndDate), [browseCurrentDate, browseEndDate]);
  const [result, setResult] = useState<{
    employeeId: string; start: string; end: string;
    days: Array<{ date: string; schedule: TimeRequestSchedule; record: AttendanceRecord | null }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!browseModalOpen || !selectedEmployeeId || dates.length === 0) return;
    let cancelled = false;
    setResult(null);
    setLoading(true);
    setLoadError(false);
    const load = async () => {
      const days: NonNullable<typeof result>["days"] = [];
      // Limit concurrent requests while resolving each date's own schedule.
      for (let offset = 0; offset < dates.length; offset += 5) {
        if (cancelled) return;
        const batch = await Promise.all(dates.slice(offset, offset + 5).map(async (date) => {
          const [schedule, record] = await Promise.all([
            fetchTimeRequestSchedule(selectedEmployeeId, date),
            api.get<AttendanceRecord | null>(`/attendance/time-log?employeeId=${selectedEmployeeId}&date=${date}`),
          ]);
          return { date, schedule, record };
        }));
        days.push(...batch);
      }
      if (!cancelled) setResult({ employeeId: selectedEmployeeId, start: browseCurrentDate, end: browseEndDate, days });
    };
    load().catch((error) => {
      if (!cancelled) {
        console.error("Failed to load time request attendance range:", error);
        setLoadError(true);
      }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedEmployeeId, browseCurrentDate, browseEndDate, browseModalOpen, dates]);

  /**
   * Match employees against active organizational filters using available IDs and names.
   */
  const matchesEmployeeFilters = useCallback(
    (emp: Employee | undefined | null) => {
      if (!emp) return false;
      if (!hasActiveBrowseFilters) return true;

      return matchesBrowseFilter(browseFilters.branch, [emp.branch_id || emp.branches?.id || "", emp.branches?.name || ""], false)
        && matchesBrowseFilter(browseFilters.workLocation, [emp.default_work_location_id || (emp as any).work_location_id || (emp as any).work_locations?.id || "", (emp as any).work_locations?.name || emp.site || ""])
        && matchesBrowseFilter(browseFilters.division, [emp.division || ""])
        && matchesBrowseFilter(browseFilters.department, [emp.department || ""])
        && matchesBrowseFilter(browseFilters.role, [emp.position || emp.role || ""])
        && matchesBrowseFilter(browseFilters.employmentType, [emp.employment_type || emp.contract_type || ""])
        && matchesBrowseFilter(browseFilters.employeeLevel, [(emp as any).level || (emp as any).employee_level || ""], false);
    },
    [hasActiveBrowseFilters, browseFilters],
  );

  /**
   * Keep browsing scoped to the selected employee and organizational filters.
   */
  const candidateEmployees = useMemo(() => {
    if (isSelfRequest) {
      if (!currentEmployee) return [];
      return matchesEmployeeFilters(currentEmployee) ? [currentEmployee] : [];
    }

    const employee = selectedEmployee || employees.find((emp) => emp.id === selectedEmployeeId);
    return employee && matchesEmployeeFilters(employee) ? [employee] : [];
  }, [isSelfRequest, currentEmployee, selectedEmployee, employees, matchesEmployeeFilters, selectedEmployeeId]);

  /**
   * Candidate attendance logs for the selected range and organizational filters
   * Build searchable attendance rows, using schedule-backed placeholders for missing records.
   */
  const employeeAttendanceLogs = useMemo(() => {
    if (candidateEmployees.length === 0 || result?.employeeId !== selectedEmployeeId || result.start !== browseCurrentDate || result.end !== browseEndDate) return [];

    const logs: Array<AttendanceRecord & { shift_info?: any; browse_schedule?: TimeRequestSchedule }> = [];

    result.days.forEach(({ date: dateStr, schedule, record: liveRecord }) => {
      candidateEmployees.forEach((emp) => {
        let match = allRecords.find(
          (r) =>
            r.employee_id === emp.id &&
            (r.date === dateStr || (r.date || "").slice(0, 10) === dateStr),
        );

        if (
          !match &&
          liveRecord &&
          liveRecord.employee_id === emp.id &&
          (liveRecord.date === dateStr || (liveRecord.date || "").slice(0, 10) === dateStr)
        ) {
          match = liveRecord;
        }

        const shiftInfo = getShiftDetailsForDate(dateStr, schedule);

        if (match) {
          logs.push({
            ...match,
            date: dateStr,
            employees: match.employees || emp,
            shift_name: match.shift_name || shiftInfo.title,
            shift_info: shiftInfo,
            browse_schedule: schedule,
          });
        } else {
          logs.push({
            id: `log-${emp.id}-${dateStr}`,
            employee_id: emp.id,
            date: dateStr,
            clock_in: null,
            clock_out: null,
            shift_name: shiftInfo.title,
            status: "absent",
            total_hours: shiftInfo.hours,
            employees: emp,
            shift_info: shiftInfo,
            browse_schedule: schedule,
          } as any);
        }
      });
    });

    /**
     * Filter browse rows by date, shift name, employee name, or employee code.
     */
    const filteredLogs = logs.filter((log) => matchesBrowseFilter(browseFilters.status, [log.status]));
    if (browseSearchQuery.trim()) {
      const q = browseSearchQuery.toLowerCase();
      return filteredLogs.filter((r) => {
        const emp = r.employees;
        const empName = emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.toLowerCase() : "";
        const empCode = (emp?.employee_code || "").toLowerCase();
        return (
          r.date.includes(q) ||
          formatDMY(r.date).dmy.includes(q) ||
          (r.shift_name || "").toLowerCase().includes(q) ||
          empName.includes(q) ||
          formatKhmerFullName(emp).toLowerCase().includes(q) ||
          empCode.includes(q)
        );
      });
    }

    return filteredLogs;
  }, [candidateEmployees, allRecords, browseCurrentDate, browseEndDate, browseSearchQuery, result, selectedEmployeeId, browseFilters.status]);

  return { employeeAttendanceLogs, loading, loadError };
}
