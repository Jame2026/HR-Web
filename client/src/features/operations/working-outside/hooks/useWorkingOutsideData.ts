import { useState, useEffect, useCallback, useMemo } from "react";
import { usePermissions } from "@/hooks/usePermissions";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service/self-service/components/outside-work/OutsideWorkCard";
import type { MissionDateRange } from "@/features/operations/missions/types";
import { formatDMY } from "@/features/operations/missions/utils/missionDateUtils";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";
import { fetchAllOutsideWork, deleteOutsideWork } from "../services/outsideWorkService";

export function useWorkingOutsideData() {
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [records, setRecords] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeOutsideRecord, setActiveOutsideRecord] = useState<OutsideWorkRecord | null>(null);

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
    const subordinateIds = isSupervisorOnly && myEmployee
      ? getSubordinateEmployeeIds(records.map((m) => m.employees).filter(Boolean) as any[], myEmployee, true)
      : null;
    return records.filter((m) => {
      if (targetBranch && m.employees?.branch_id && m.employees.branch_id !== targetBranch) return false;
<<<<<<< HEAD
      if (isSupervisorOnly && myEmployee) {
        const allEmployees = records.map((record) => record.employees).filter(Boolean) as any[];
        const subordinateIds = getSubordinateEmployeeIds(allEmployees, myEmployee, true);
        const isSelf = m.assigned_to === myEmployee.id;
        const isSubordinate = subordinateIds.has(m.assigned_to);
        if (!isSelf && !isSubordinate) return false;
      }
=======
      if (subordinateIds && (!m.assigned_to || !subordinateIds.has(m.assigned_to))) return false;
>>>>>>> c1e7d4fb (fix code)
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

  // Filtered records
  const filteredRecords = useMemo(() => {
    return scopedRecords.filter((m) => {
      // 1. Work type filter
      if (selectedType) {
        const t = (m.work_type || m.mission_type || "Outside Work").trim();
        if (t !== selectedType) return false;
      }

      // 2. Filter scope (daily / hourly / half_day)
      if (selectedFilter !== "all") {
        if (selectedFilter === "daily" && m.mission_for && m.mission_for !== "daily") return false;
        if (selectedFilter === "hourly" && m.mission_for !== "hourly") return false;
        if (selectedFilter === "half_day" && m.mission_for !== "half_day") return false;
      }

      // 3. Status filter
      if (selectedStatus !== "all") {
        const status = (m.status || "").toLowerCase();
        const workStatus = (m.work_status || "").toLowerCase();

        if (selectedStatus === "approved") {
          const isApproved =
            status === "in_progress" ||
            status === "approved" ||
            status === "completed" ||
            status === "done" ||
            workStatus === "checked_in" ||
            workStatus === "checked_out";
          if (!isApproved) return false;
        } else if (selectedStatus === "pending") {
          const isPending = status === "blocked" || status === "pending";
          if (!isPending) return false;
        } else if (selectedStatus === "rejected") {
          const isRejected = status === "rejected" || status === "cancelled";
          if (!isRejected) return false;
        } else if (selectedStatus === "voided") {
          const isVoided = status === "voided" || status === "cancelled";
          if (!isVoided) return false;
        }
      }

      // 4. Date range filter with custom range support
      if (dateRange.start || dateRange.end) {
        const checkInDate = m.work_date || m.work_checked_in_at || m.from_date || m.created_at;
        if (!checkInDate) return false;
        const d = checkInDate.includes("T") ? checkInDate.split("T")[0] : checkInDate;
        if (dateRange.start && d < dateRange.start) return false;
        if (dateRange.end && d > dateRange.end) return false;
      }

      // 5. Search query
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
  }, [scopedRecords, selectedType, selectedFilter, selectedStatus, dateRange, searchQuery]);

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

  const handleExportExcel = useCallback(() => {
    if (filteredRecords.length === 0) {
      toast.info("No records to export");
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
        `"${dateStr}"`,
        `"${empName.replace(/"/g, '""')}"`,
        `"${empCode.replace(/"/g, '""')}"`,
        `"${pos.replace(/"/g, '""')}"`,
        `"${div.replace(/"/g, '""')}"`,
        `"${dept.replace(/"/g, '""')}"`,
        `"${(r.work_type || "Outside Work").replace(/"/g, '""')}"`,
        `"${checkIn}"`,
        `"${checkOut}"`,
        `""`,
        `"${status}"`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `working_outside_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Working outside records exported successfully");
  }, [filteredRecords]);

  const handleDelete = async (m: MissionRecord) => {
    if (!window.confirm(`Are you sure you want to delete "${m.title}"?`)) return;
    try {
      await deleteOutsideWork(m.id);
      toast.success("Record deleted successfully.");
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete record.");
    }
  };

  return {
    records,
    setRecords,
    loading,
    activeOutsideRecord,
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
