import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth, usePermissions } from "@/features/auth";
import { useTimeLogEmployeeSchedule } from "./useTimeLogEmployeeSchedule";
import { toast } from "@/components/Toast";
import { toYMD } from "@/lib/date";
import { saveTimeLogRecord } from "../services/timeLogService";
import type { Employee, WorkLocation } from "../types";
import { matchAttendanceEmployee } from "../searchUtils";

interface UseCreateTimeLogProps {
  employees: Employee[];
  initialWorkLocations?: WorkLocation[];
  initialEmployeeId?: string;
  isEmployeeFixed?: boolean;
  onSaved?: () => Promise<void> | void;
  onBack: () => void;
  activeBranchId?: string | null;
}

export function useCreateTimeLog({
  employees, initialEmployeeId, isEmployeeFixed = false, onSaved, onBack, activeBranchId,
}: UseCreateTimeLogProps) {
  const { user } = useAuth();
  const actorName = (user?.user_metadata?.display_name as string) || user?.email || "Unknown";
  const { role } = usePermissions();

  const [employeeId, setEmployeeId] = useState<string>(initialEmployeeId || "");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const employeeDropdownRef = useRef<HTMLDivElement>(null);
  const {
    employeeBuId, employeeBranchName, sites, setSites, logSiteId, setLogSiteId,
    refreshingSites, loadSitesForBu, workStartTime, setWorkStartTime, graceMinutes, setGraceMinutes,
  } = useTimeLogEmployeeSchedule({ employeeId, employees, activeBranchId });
  const [date, setDate] = useState<string>(() => toYMD(new Date()));

  // Existing attendance record on this date (if any)
  const [existingRecord, setExistingRecord] = useState<any | null>(null);

  const [statusMode, setStatusMode] = useState<"auto" | "ontime" | "late">("auto");

  const initDate = (user as any)?.last_sign_in_at ? new Date((user as any).last_sign_in_at) : new Date();
  const rawH = initDate.getHours();
  const [hour, setHour] = useState<string>(String(rawH % 12 || 12).padStart(2, "0"));
  const [minute, setMinute] = useState<string>(String(initDate.getMinutes()).padStart(2, "0"));
  const [period, setPeriod] = useState<"AM" | "PM">(rawH >= 12 ? "PM" : "AM");
  const [logType, setLogType] = useState<"in" | "out">("in");
  const [remark, setRemark] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const saveMenuRef = useRef<HTMLDivElement>(null);

  // Check existing attendance record on selected date for this employee
  useEffect(() => {
    if (!employeeId || !date) {
      setExistingRecord(null);
      return;
    }
    let cancelled = false;
    api
      .get<any>(`/attendance/time-log?employeeId=${employeeId}&date=${date}`)
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        setExistingRecord(data || null);

        if (data) {
          // If check-in already exists, load what was set for them (Time In: 10:00 AM, On Time, Notes)
          // Do NOT automatically switch to checkout — keep on Time In so user never accidentally checks out
          if (data.clock_in) {
            setLogType("in");
            const [inH, inM] = data.clock_in.slice(0, 5).split(":").map(Number);
            setHour(String(inH % 12 || 12).padStart(2, "0"));
            setMinute(String(inM).padStart(2, "0"));
            setPeriod(inH >= 12 ? "PM" : "AM");
            if (data.status) setStatusMode(data.status);
            if (data.notes) setRemark(data.notes.replace(/^\[Time Log\]\s*/, ""));
            setWorkStartTime(data.clock_in.slice(0, 5));
          }
        }
      });
    return () => { cancelled = true; };
  }, [employeeId, date, setWorkStartTime]);

  // Switch punch type with smart prefill from existing record
  const handleSelectLogType = (type: "in" | "out") => {
    setLogType(type);
    if (type === "in") {
      if (existingRecord?.clock_in) {
        const [inH, inM] = existingRecord.clock_in.slice(0, 5).split(":").map(Number);
        setHour(String(inH % 12 || 12).padStart(2, "0"));
        setMinute(String(inM).padStart(2, "0"));
        setPeriod(inH >= 12 ? "PM" : "AM");
        if (existingRecord.status) setStatusMode(existingRecord.status);
        if (existingRecord.notes) setRemark(existingRecord.notes.replace(/^\[Time Log\]\s*/, ""));
        if (existingRecord.status === "ontime") setWorkStartTime(existingRecord.clock_in.slice(0, 5));
      } else {
        const refNow = new Date();
        const rH = refNow.getHours();
        setHour(String(rH % 12 || 12).padStart(2, "0"));
        setMinute(String(refNow.getMinutes()).padStart(2, "0"));
        setPeriod(rH >= 12 ? "PM" : "AM");
        setRemark("");
        setStatusMode("auto");
      }
    } else {
      if (existingRecord?.clock_out) {
        const [outH, outM] = existingRecord.clock_out.slice(0, 5).split(":").map(Number);
        setHour(String(outH % 12 || 12).padStart(2, "0"));
        setMinute(String(outM).padStart(2, "0"));
        setPeriod(outH >= 12 ? "PM" : "AM");
      } else {
        const refNow = new Date();
        const rH = refNow.getHours();
        setHour(String(rH % 12 || 12).padStart(2, "0"));
        setMinute(String(refNow.getMinutes()).padStart(2, "0"));
        setPeriod(rH >= 12 ? "PM" : "AM");
        setRemark("");
      }
    }
  };

  useEffect(() => { if (initialEmployeeId) setEmployeeId(initialEmployeeId); }, [initialEmployeeId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (employeeDropdownRef.current && !employeeDropdownRef.current.contains(e.target as Node)) setIsEmployeeDropdownOpen(false);
      if (saveMenuRef.current && !saveMenuRef.current.contains(e.target as Node)) setSaveMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selectedEmployee = useMemo(() => employees.find((e) => e.id === employeeId) || null, [employees, employeeId]);
  const filteredEmployees = useMemo(() => {
    return employees.filter((e) =>
      matchAttendanceEmployee(e, employeeSearchQuery, activeBranchId)
    );
  }, [employees, employeeSearchQuery, activeBranchId]);

  const handleHourBlur = () => { const v = parseInt(hour, 10); setHour(String(isNaN(v) || v < 1 ? 1 : v > 12 ? 12 : v).padStart(2, "0")); };
  const handleMinuteBlur = () => { const v = parseInt(minute, 10); setMinute(String(isNaN(v) || v < 0 ? 0 : v > 59 ? 59 : v).padStart(2, "0")); };

  const compute24hTime = (): string => {
    let h = parseInt(hour, 10) || 8;
    const m = parseInt(minute, 10) || 0;
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
  };

  // Live evaluation: scan <= workStartTime + grace is ontime; scan > grace counts late
  const liveEvaluation = useMemo(() => {
    let h = parseInt(hour, 10) || 9;
    const m = parseInt(minute, 10) || 0;
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    const punchMin = h * 60 + m;
    const [stH, stM] = workStartTime.split(":").map(Number);
    const startMin = (isNaN(stH) ? 9 : stH) * 60 + (isNaN(stM) ? 0 : stM);
    const graceThresholdMin = startMin + graceMinutes;
    const isLate = punchMin > graceThresholdMin;
    const calcLateMin = isLate ? punchMin - startMin : 0;
    const calcStatus: "ontime" | "late" = isLate ? "late" : "ontime";
    const effectiveStatus = statusMode === "auto" ? calcStatus : statusMode;
    const effectiveLateMinutes = effectiveStatus === "late"
      ? (calcLateMin > 0 ? calcLateMin : Math.max(1, punchMin - startMin > 0 ? punchMin - startMin : 1))
      : 0;
    return { isLate, calcLateMin, calcStatus, effectiveStatus, effectiveLateMinutes };
  }, [hour, minute, period, workStartTime, graceMinutes, statusMode]);

  const handleSave = async (andNew: boolean = false) => {
    if (!employeeId) return toast(appUiText("Validation Error"), appUiText("Please select an employee."), "warning");
    if (!date) return toast(appUiText("Validation Error"), appUiText("Please select a date."), "warning");

    setSaving(true);
    try {
      await saveTimeLogRecord({
        employeeId, date, time24h: compute24hTime(), logType, logSiteId, sites,
        remark, actorName, actorRole: role?.name || "Staff",
        effectiveBranch: employeeBuId, displayTime: `${hour}:${minute} ${period}`,
        customStatus: liveEvaluation.effectiveStatus,
        customLateMinutes: liveEvaluation.effectiveLateMinutes,
        workStartTime, graceMinutes,
      });
      toast(appUiText("Time Log Saved"), appUiText("{{value0}} ({{value1}}) recorded.", { value0: (logType === "in" ? "Time In" : "Time Out"), value1: (liveEvaluation.effectiveStatus === "late" ? `Late ${liveEvaluation.effectiveLateMinutes}m` : "On Time") }), "success");
      await onSaved?.();

      if (andNew) {
        const refNow = new Date(), rH = refNow.getHours();
        setPeriod(rH >= 12 ? "PM" : "AM");
        setHour(String(rH % 12 || 12).padStart(2, "0"));
        setMinute(String(refNow.getMinutes()).padStart(2, "0"));
        setRemark("");
        if (!isEmployeeFixed) { setEmployeeId(""); setSites([]); setLogSiteId(""); }
      } else {
        onBack();
      }
    } catch (err: any) {
      toast(appUiText("Save Error"), err?.message || appUiText("Failed to record time log."), "error");
    } finally {
      setSaving(false);
    }
  };

  return {
    employeeId, employeeSearchQuery, setEmployeeSearchQuery,
    isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, employeeDropdownRef,
    sites, logSiteId, setLogSiteId, refreshingSites, handleRefreshSites: () => loadSitesForBu(employeeBuId || "", logSiteId),
    date, setDate, hour, setHour, minute, setMinute, period, setPeriod,
    logType, setLogType: handleSelectLogType, remark, setRemark, saving, saveMenuOpen, setSaveMenuOpen,
    saveMenuRef, selectedEmployee, filteredEmployees, handleSelectEmployee: (id: string) => { setEmployeeId(id); setIsEmployeeDropdownOpen(false); },
    handleHourBlur, handleMinuteBlur, handleSave, employeeBranchName, employeeBuId,
    workStartTime, setWorkStartTime, graceMinutes, setGraceMinutes, statusMode, setStatusMode, liveEvaluation,
    existingRecord,
  };
}
