import { useState, useEffect, useCallback, useMemo } from "react";
import { usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service/self-service/components/outside-work/OutsideWorkCard";
import type { DatePreset } from "@/features/time-attendance/attendance/types";
import { computeDateRangeBounds } from "@/features/time-attendance/attendance/hooks/attendanceDateRangeUtils";
import { toYMD } from "@/lib/date";
import { fetchAllOutsideWork } from "../services/outsideWorkService";
import { deleteOutsideWork } from "../services/outsideWorkService";

export function useWorkingOutsideData() {
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [records, setRecords] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeOutsideRecord, setActiveOutsideRecord] = useState<OutsideWorkRecord | null>(null);

  const todayYMD = useMemo(() => toYMD(new Date()), []);
  const [filterDatePreset, setFilterDatePreset] = useState<DatePreset>("today");
  const [singleDate, setSingleDate] = useState(() => toYMD(new Date()));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllOutsideWork();
      setRecords(data);
      if (myEmployee?.id) {
        const active = data.find((t) => t.assigned_to === myEmployee.id && t.work_status === "checked_in");
        setActiveOutsideRecord((active as unknown as OutsideWorkRecord) || null);
      }
    } catch (err) {
      console.error("Failed to load working outside records:", err);
    } finally {
      setLoading(false);
    }
  }, [myEmployee?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scopedRecords = useMemo(() => {
    return records.filter((m) => {
      if (targetBranch && m.employees?.branch_id && m.employees.branch_id !== targetBranch) return false;
      if (isSupervisorOnly && myEmployee) {
        const allEmployees = records.map((record) => record.employees).filter(Boolean) as any[];
        const subordinateIds = getSubordinateEmployeeIds(allEmployees, myEmployee, true);
        const isSelf = m.assigned_to === myEmployee.id;
        const isSubordinate = subordinateIds.has(m.assigned_to);
        if (!isSelf && !isSubordinate) return false;
      }
      return true;
    });
  }, [records, targetBranch, isSupervisorOnly, myEmployee]);

  const dateRangeBounds = useMemo(
    () => computeDateRangeBounds(filterDatePreset, todayYMD, singleDate, fromDate, toDate),
    [filterDatePreset, todayYMD, singleDate, fromDate, toDate]
  );

  const filteredRecords = useMemo(() => {
    return scopedRecords.filter((m) => {
      const checkInDate = m.work_checked_in_at || m.from_date || m.created_at;
      if (!checkInDate) return false;
      const d = checkInDate.slice(0, 10);
      if (dateRangeBounds && (d < dateRangeBounds.start || d > dateRangeBounds.end)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const empName = `${m.employees?.first_name || ""} ${m.employees?.last_name || ""} ${m.employees?.display_name || ""}`.toLowerCase();
        const empCode = (m.employees?.employee_code || "").toLowerCase();
        const pos = (m.employees?.position || m.employees?.role || "").toLowerCase();
        const div = (m.employees?.division || "").toLowerCase();
        const dept = (m.employees?.department || "").toLowerCase();
        const title = (m.title || "").toLowerCase();
        const address = (m.work_address || m.work_check_out_address || "").toLowerCase();
        if (
          !empName.includes(q) &&
          !empCode.includes(q) &&
          !pos.includes(q) &&
          !div.includes(q) &&
          !dept.includes(q) &&
          !title.includes(q) &&
          !address.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [scopedRecords, dateRangeBounds, searchQuery]);

  const totalDuration = filteredRecords.reduce((sum, r) => {
    if (r.work_checked_in_at && r.work_checked_out_at) {
      return sum + (new Date(r.work_checked_out_at).getTime() - new Date(r.work_checked_in_at).getTime());
    }
    return sum;
  }, 0);

  const totalHours = totalDuration / 3600000;
  const completedCount = filteredRecords.filter((r) => r.work_status === "checked_out").length;

  const handleDelete = async (m: MissionRecord) => {
    if (!window.confirm(`Are you sure you want to delete "${m.title}"?`)) return;
    try {
      await deleteOutsideWork(m.id);
      toast("Deleted", "Record deleted successfully.", "success");
      await loadData();
    } catch (err: any) {
      toast("Error", err.message || "Failed to delete record.", "error");
    }
  };

  return {
    records,
    setRecords,
    loading,
    activeOutsideRecord,
    filterDatePreset,
    setFilterDatePreset,
    singleDate,
    setSingleDate,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    todayYMD,
    dateRangeBounds,
    searchQuery,
    setSearchQuery,
    filteredRecords,
    filteredByMonth: filteredRecords,
    totalHours,
    completedCount,
    isSupervisorOnly,
    isAdmin,
    isSuperAdmin,
    isEmployee,
    myEmployee,
    loadData,
    handleDelete,
  };
}
