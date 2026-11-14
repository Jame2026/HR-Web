import { useCallback, useEffect, useMemo, useState } from "react";
import type { AttendanceRecord, Employee } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { getShiftDetailsForDate, matchesBrowseFilter } from "./timeRequestViewUtils";
import type { useTimeRequestBrowseState } from "./useTimeRequestBrowseState";

type BrowseState = ReturnType<typeof useTimeRequestBrowseState>;
interface Props {
  selectedEmployeeId: string; browseCurrentDate: string; browseFilters: BrowseState["browseFilters"];
  hasActiveBrowseFilters: boolean; isSelfRequest: boolean; currentEmployee: Employee | null;
  selectedEmployee: Employee | null; employees: Employee[]; allRecords: AttendanceRecord[]; browseSearchQuery: string;
}

export function useTimeRequestBrowseData({ selectedEmployeeId, browseCurrentDate, browseFilters, hasActiveBrowseFilters, isSelfRequest, currentEmployee, selectedEmployee, employees, allRecords, browseSearchQuery }: Readonly<Props>) {
  // Fetch the current attendance record from the authenticated API for this employee and date.
  const [liveRecord, setLiveRecord] = useState<AttendanceRecord | null>(null);

  useEffect(() => {
    if (!selectedEmployeeId || !browseCurrentDate) {
      setLiveRecord(null);
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const data = await api.get<AttendanceRecord | null>(
          `/attendance/time-log?employeeId=${selectedEmployeeId}&date=${browseCurrentDate}`
        ).catch(() => null);

        if (!isMounted) return;
        setLiveRecord(data || null);
      } catch {
        if (!isMounted) return;
        setLiveRecord(null);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [selectedEmployeeId, browseCurrentDate]);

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

  const candidateEmployees = useMemo(() => {
    if (isSelfRequest) {
      if (!currentEmployee) return [];
      return matchesEmployeeFilters(currentEmployee) ? [currentEmployee] : [];
    }

    if (hasActiveBrowseFilters) {
      return employees.filter((emp) => matchesEmployeeFilters(emp));
    }

    if (selectedEmployee) {
      return [selectedEmployee];
    }

    return employees;
  }, [isSelfRequest, currentEmployee, selectedEmployee, employees, hasActiveBrowseFilters, matchesEmployeeFilters]);

  // Candidate attendance logs for Browse modal (Filtered by Day & Multi-category filters)
  const employeeAttendanceLogs = useMemo(() => {
    if (candidateEmployees.length === 0) return [];

    const dateStr = browseCurrentDate;
    const logs: Array<AttendanceRecord & { shift_info?: any }> = [];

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

      const shiftInfo = getShiftDetailsForDate(dateStr);

      if (match) {
        logs.push({
          ...match,
          employees: match.employees || emp,
          shift_name: match.shift_name || shiftInfo.title,
          shift_info: shiftInfo,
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
        } as any);
      }
    });

    if (browseSearchQuery.trim()) {
      const q = browseSearchQuery.toLowerCase();
      return logs.filter((r) => {
        const emp = r.employees;
        const empName = emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.toLowerCase() : "";
        const empCode = (emp?.employee_code || "").toLowerCase();
        return (
          r.date.includes(q) ||
          (r.shift_name || "").toLowerCase().includes(q) ||
          empName.includes(q) ||
          empCode.includes(q)
        );
      });
    }

    return logs;
  }, [candidateEmployees, allRecords, liveRecord, browseCurrentDate, browseSearchQuery]);

  return { employeeAttendanceLogs };
}
