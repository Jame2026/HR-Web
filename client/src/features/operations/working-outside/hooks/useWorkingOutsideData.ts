import { useState, useEffect, useCallback, useMemo } from "react";
import { usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service/self-service/components/outside-work/OutsideWorkCard";
import { fetchAllOutsideWork } from "../services/outsideWorkService";
import { deleteMission } from "../../missions/services/missionService";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function useWorkingOutsideData() {
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [records, setRecords] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeOutsideRecord, setActiveOutsideRecord] = useState<OutsideWorkRecord | null>(null);

  const [filterMonth, setFilterMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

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
        const subordinateIds = getSubordinateEmployeeIds(myEmployee.id);
        const isSelf = m.assigned_to === myEmployee.id;
        const isSubordinate = subordinateIds.includes(m.assigned_to);
        if (!isSelf && !isSubordinate) return false;
      }
      return true;
    });
  }, [records, targetBranch, isSupervisorOnly, myEmployee]);

  const filteredByMonth = useMemo(() => {
    return scopedRecords.filter((m) => {
      const checkInDate = m.work_checked_in_at || m.from_date || m.created_at;
      if (!checkInDate) return false;
      return checkInDate.slice(0, 7) === filterMonth;
    });
  }, [scopedRecords, filterMonth]);

  const totalDuration = filteredByMonth.reduce((sum, r) => {
    if (r.work_checked_in_at && r.work_checked_out_at) {
      return sum + (new Date(r.work_checked_out_at).getTime() - new Date(r.work_checked_in_at).getTime());
    }
    return sum;
  }, 0);

  const totalHours = totalDuration / 3600000;
  const completedCount = filteredByMonth.filter((r) => r.work_status === "checked_out").length;

  const monthOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      options.push({ value: val, label: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` });
    }
    return options;
  }, []);

  const handleDelete = async (m: MissionRecord) => {
    if (!window.confirm(`Are you sure you want to delete "${m.title}"?`)) return;
    try {
      await deleteMission(m.id);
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
    filterMonth,
    setFilterMonth,
    monthOptions,
    filteredByMonth,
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

