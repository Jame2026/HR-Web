import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { filterOutsideRecords } from "./filterOutsideRecords";
import { useState, useEffect, useCallback, useMemo } from "react";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service";
import type { MissionDateRange } from "@/features/missions";
import { formatDMY } from "@/features/missions";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { fetchOutsideCheckoutContext, type OutsideCheckoutContext, fetchAllOutsideWork, deleteOutsideWork } from "../services/outsideWorkService";

export function useWorkingOutsideData() {
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [records, setRecords] = useState<MissionRecord[]>([]);
  const [checkoutContext, setCheckoutContext] = useState<OutsideCheckoutContext | null>(null);
  const [loading, setLoading] = useState(true);
  const activeOutsideRecord = useMemo(() => {
    if (!myEmployee?.id) return null;
    return (records.find(t => t.assigned_to === myEmployee.id && t.work_status === "checked_in") as unknown as OutsideWorkRecord) || null;
  }, [records, myEmployee?.id]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const currentYear = new Date().getFullYear();
  const [dateRange, setDateRange] = useState<MissionDateRange>({
    start: `${currentYear}-01-01`,
    end: `${currentYear}-12-31`,
    label: `01/01/${currentYear} - 31/12/${currentYear}`,
  });

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [data, context] = await Promise.allSettled([fetchAllOutsideWork(), fetchOutsideCheckoutContext()]);
      if (data.status === 'fulfilled') setRecords(data.value);
      setCheckoutContext(context.status === 'fulfilled' ? context.value : null);
    } catch (err) {
      console.error("Failed to load working outside records:", err);
    } finally {
      setLoading(false);
    }
  }, []);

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

  // Extract unique work types
  const workTypes = useMemo(() => {
    const set = new Set<string>();
    scopedRecords.forEach((r) => {
      const t = (r.work_type || r.mission_type || "Outside Work").trim();
      if (t) set.add(t);
    });
    return Array.from(set).sort();
  }, [scopedRecords]);

  const filteredRecords = useMemo(() => filterOutsideRecords(scopedRecords, selectedType, selectedFilter, selectedStatus, dateRange, searchQuery), [scopedRecords, selectedType, selectedFilter, selectedStatus, dateRange, searchQuery]);

  const handleDateRangePreset = useCallback(
    (preset: string, customStart?: string, customEnd?: string, customLabel?: string) => {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth();

      if (preset === "this_year") {
        setDateRange({
          start: `${y}-01-01`,
          end: `${y}-12-31`,
          label: `01/01/${y} - 31/12/${y}`,
        });
      } else if (preset === "this_month") {
        const lastDay = new Date(y, m + 1, 0).getDate();
        const mStr = String(m + 1).padStart(2, "0");
        setDateRange({
          start: `${y}-${mStr}-01`,
          end: `${y}-${mStr}-${String(lastDay).padStart(2, "0")}`,
          label: `01/${mStr}/${y} - ${String(lastDay).padStart(2, "0")}/${mStr}/${y}`,
        });
      } else if (preset === "last_month") {
        const prevMonthDate = new Date(y, m - 1, 1);
        const py = prevMonthDate.getFullYear();
        const pm = prevMonthDate.getMonth();
        const lastDay = new Date(py, pm + 1, 0).getDate();
        const pmStr = String(pm + 1).padStart(2, "0");
        setDateRange({
          start: `${py}-${pmStr}-01`,
          end: `${py}-${pmStr}-${String(lastDay).padStart(2, "0")}`,
          label: `01/${pmStr}/${py} - ${String(lastDay).padStart(2, "0")}/${pmStr}/${py}`,
        });
      } else if (preset === "today") {
        const mStr = String(m + 1).padStart(2, "0");
        const dStr = String(now.getDate()).padStart(2, "0");
        setDateRange({
          start: `${y}-${mStr}-${dStr}`,
          end: `${y}-${mStr}-${dStr}`,
          label: `${dStr}/${mStr}/${y}`,
        });
      } else if (preset === "all") {
        setDateRange({
          start: "",
          end: "",
          label: "All Time",
        });
      } else if (customStart && customEnd) {
        let s = customStart;
        let e = customEnd;
        if (s > e) [s, e] = [e, s];
        const label = customLabel || (s === e ? formatDMY(s) : `${formatDMY(s)} - ${formatDMY(e)}`);
        setDateRange({
          start: s,
          end: e,
          label,
        });
      }
    },
    []
  );

  const handleExportExcel = useCallback(async () => {
    if (filteredRecords.length === 0) {
      toast.info(appUiText("No records to export"));
      return;
    }

    const headers = [
      "No",
      "Date",
      "Employee Name",
      "Employee Code",
      "Position",
      "Division",
      "Department",
      "Work Type",
      "Check-in",
      "Check-out",
      "Duration",
      "Status",
    ];

    const rows = filteredRecords.map((r, idx) => {
      const emp = r.employees as any;
      const empName = emp ? formatKhmerFullName(emp) : "";
      const empCode = emp?.employee_code || emp?.biometric_user_id || "";
      const pos = emp?.position || emp?.role || "";
      const div = emp?.division || "";
      const dept = emp?.department || "";
      const dateStr = formatDMY(r.work_date || r.work_checked_in_at || r.from_date || r.created_at);
      const checkIn = r.work_checked_in_at ? new Date(r.work_checked_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
      const checkOut = r.work_checked_out_at ? new Date(r.work_checked_out_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
      const status = r.work_status === "checked_in" ? "Checked In" : r.work_status === "checked_out" ? "Checked Out" : r.status || "Pending";

      return [
        idx + 1,
        dateStr, empName, empCode, pos, div, dept,
        r.work_type || "Outside Work", checkIn, checkOut, "", status,
      ];
    });

    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, ...rows]), "Working Outside");
      await XLSX.writeFile(workbook, `working_outside_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(appUiText("Working outside records exported successfully"));
    } catch {
      toast.error(appUiText("Failed to export records"));
    }
  }, [filteredRecords]);

  const handleDelete = async (m: MissionRecord) => {
    // Same right-side confirmation card as Change Status deletion.
    if (!await confirmAction({
      title: appUiText("Delete this record?"),
      message: appUiText("Are you sure you want to delete \"{{value0}}\"?", { value0: (m.title) }),
      confirmLabel: appUiText("Delete"),
      tone: "danger",
      placement: "right",
    })) return;
    try {
      await deleteOutsideWork(m.id);
      toast.success(appUiText("Record deleted successfully."));
      await loadData();
    } catch (err: any) {
      toast.error(err.message || appUiText("Failed to delete record."));
    }
  };

  return {
    records,
    setRecords,
    loading,
    activeOutsideRecord,
    checkoutContext,
    searchQuery,
    setSearchQuery,
    selectedType,
    setSelectedType,
    selectedFilter,
    setSelectedFilter,
    selectedStatus,
    setSelectedStatus,
    dateRange,
    workTypes,
    handleDateRangePreset,
    handleExportExcel,
    filteredRecords,
    isSupervisorOnly,
    isAdmin,
    isSuperAdmin,
    isEmployee,
    myEmployee,
    loadData,
    handleDelete,
  };
}
