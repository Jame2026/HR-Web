import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee, WorkLocation } from "../types";

interface UseTimeLogEmployeeScheduleProps {
  employeeId: string;
  employees: Employee[];
  activeBranchId?: string | null;
}

export function useTimeLogEmployeeSchedule({
  employeeId, employees, activeBranchId,
}: UseTimeLogEmployeeScheduleProps) {
  const [employeeBuId, setEmployeeBuId] = useState<string | null>(null);
  const [employeeBranchName, setEmployeeBranchName] = useState<string | null>(null);
  const [sites, setSites] = useState<WorkLocation[]>([]);
  const [logSiteId, setLogSiteId] = useState<string>("");
  const [refreshingSites, setRefreshingSites] = useState(false);

  // Work Schedule & Late Arrival Controls (dynamic from shift/branch/location/existing log)
  const [workStartTime, setWorkStartTime] = useState<string>("09:00");
  const [graceMinutes, setGraceMinutes] = useState<number>(15);

  const loadSitesForBu = useCallback(async (buId: string, prefLocId?: string | null) => {
    setRefreshingSites(true);
    try {
      const allLocs = await api.get<WorkLocation[]>("/reference/work-locations").catch(() => []);
      const locs = (allLocs || []).filter((w) => w.branch_id === buId);
      if (locs.length > 0) {
        setSites(locs);
        const matched = prefLocId ? locs.find((s) => s.id === prefLocId) : null;
        setLogSiteId(matched ? matched.id : "");
      }
    } finally {
      setTimeout(() => setRefreshingSites(false), 250);
    }
  }, []);

  // Fetch employee BU, sites, and configured work start schedule
  useEffect(() => {
    if (!employeeId) {
      setEmployeeBuId(null);
      setEmployeeBranchName(null);
      setSites([]);
      setLogSiteId("");
      return;
    }
    const localEmp = employees.find((e) => e.id === employeeId);
    if (localEmp?.branch_id) {
      setEmployeeBuId(localEmp.branch_id);
      setEmployeeBranchName((localEmp.branches as any)?.name || null);
      loadSitesForBu(localEmp.branch_id, localEmp.default_work_location_id);
    }
    let cancelled = false;
    api
      .get<any>(`/employees/${employeeId}`)
      .catch(() => null)
      .then((empData) => {
        if (cancelled || !empData) return;
        const buId = empData.branch_id || activeBranchId;
        setEmployeeBuId(buId);
        setEmployeeBranchName((empData.branches as any)?.name || null);
        if (buId) loadSitesForBu(buId, empData.default_work_location_id);

        // Dynamically resolve scheduled work start time & grace minutes (Shift takes priority)
        let resolvedStart: string | null = null;
        let resolvedGrace: number | null = null;

        const empShift = (empData as any)?.shifts;
        if (empShift) {
          if (empShift.start_time) resolvedStart = empShift.start_time.slice(0, 5);
          if (empShift.late_grace_minutes != null) resolvedGrace = empShift.late_grace_minutes;
          if (empShift.notes) {
            try {
              const extra = typeof empShift.notes === "object" ? empShift.notes : JSON.parse(empShift.notes);
              if (extra?.late_grace_minutes != null) resolvedGrace = extra.late_grace_minutes;
              if (extra?.time_table?.[0]?.time_in) resolvedStart = extra.time_table[0].time_in.slice(0, 5);
            } catch {
              // ignore
            }
          }
        }

        if (!resolvedStart || resolvedGrace == null) {
          const wl = (empData as any)?.work_locations;
          if (wl?.work_start_time) {
            if (!resolvedStart) resolvedStart = wl.work_start_time.slice(0, 5);
            if (resolvedGrace == null && wl.late_grace_minutes != null) resolvedGrace = wl.late_grace_minutes;
          } else if ((empData as any)?.branches?.work_start_time) {
            if (!resolvedStart) resolvedStart = (empData as any).branches.work_start_time.slice(0, 5);
            if (resolvedGrace == null && (empData as any).branches.late_grace_minutes != null) {
              resolvedGrace = (empData as any).branches.late_grace_minutes;
            }
          }
        }

        // Parse custom working_hour string if configured (e.g. "10:00 AM - 7:00 PM" or "10:00")
        if (empData.working_hour) {
          const m = empData.working_hour.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
          if (m) {
            let whH = parseInt(m[1], 10);
            const whM = m[2];
            const whPeriod = m[3]?.toUpperCase();
            if (whPeriod === "PM" && whH < 12) whH += 12;
            if (whPeriod === "AM" && whH === 12) whH = 0;
            resolvedStart = `${String(whH).padStart(2, "0")}:${whM}`;
          }
        }

        if (resolvedStart) {
          setWorkStartTime(resolvedStart);
        }
        if (resolvedGrace != null) {
          setGraceMinutes(resolvedGrace);
        }
      });
    return () => { cancelled = true; };
  }, [employeeId, employees, activeBranchId, loadSitesForBu]);

  return {
    employeeBuId, employeeBranchName, sites, setSites, logSiteId, setLogSiteId,
    refreshingSites, loadSitesForBu, workStartTime, setWorkStartTime, graceMinutes, setGraceMinutes,
  };
}
