import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useBranchScope } from "@/context/BranchContext";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord, MissionDateRange } from "../types";
import { fetchAllMissions, updateMissionStatus, deleteMission } from "../services/missionService";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDMY } from "../utils/missionDateUtils";

export function useMissionsData() {
  const [searchParams] = useSearchParams();
  const { isAdmin, isSuperAdmin, isLineManager } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const { targetBranch } = useBranchScope();

  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const currentYear = new Date().getFullYear();
  const [dateRange, setDateRange] = useState<MissionDateRange>({
    start: `${currentYear}-01-01`,
    end: `${currentYear}-12-31`,
    label: `01/01/${currentYear} - 31/12/${currentYear}`,
  });

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createMode, setCreateMode] = useState<"self" | "for_employee">("for_employee");
  const [selectedMission, setSelectedMission] = useState<MissionRecord | null>(null);

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const all = await fetchAllMissions();
      setMissions(all);
    } catch (err) {
      // Surface the failure instead of rendering an empty list that looks like
      // "the mission was never created".
      console.error("Failed to load missions:", err);
      toast(appUiText("Error"), (err as Error)?.message || appUiText("Failed to load missions"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const modalParam = searchParams.get("modal") || searchParams.get("create");
    if (modalParam) {
      setCreateMode(modalParam === "self" ? "self" : "for_employee");
      setShowCreateModal(true);
    }
  }, [searchParams]);

  // Scope to branch & line-manager subordinates; exclude outside work
  const scopedMissions = useMemo(() => {
    let list = missions.filter((m) => {
      const type = (m.mission_type || "").trim().toLowerCase();
      return (
        !m.is_outside_work &&
        type !== "outside work / mission" &&
        type !== "outside work" &&
        type !== "working outside"
      );
    });

    if (isSupervisorOnly && myEmployee) {
      const allEmps = list.map((m) => m.employees).filter(Boolean) as any[];
      const subIds = getSubordinateEmployeeIds(allEmps, myEmployee, true);
      list = list.filter((m) => m.assigned_to && subIds.has(m.assigned_to));
    }

    if (targetBranch) {
      // The server already scopes rows by role. This client-side branch filter
      // only trims cross-branch noise, so it must never hide a row just
      // because its employee payload omits branch info, nor hide a mission the
      // current user created/owns.
      list = list.filter((m) => {
        const row = m as any;
        if (myEmployee?.id && (row.assigned_to === myEmployee.id || row.employee_id === myEmployee.id)) return true;
        const emp = m.employees as any;
        const rowBranch = row.branch_id ?? emp?.branch_id ?? emp?.default_branch_id ?? null;
        return !rowBranch || rowBranch === targetBranch;
      });
    }

    return list;
  }, [missions, isSupervisorOnly, myEmployee, targetBranch]);

  // Unique mission types
  const missionTypes = useMemo(() => {
    const set = new Set<string>();
    scopedMissions.forEach((m) => {
      if (m.mission_type && m.mission_type.trim()) {
        set.add(m.mission_type.trim());
      }
    });
    return Array.from(set).sort();
  }, [scopedMissions]);

  // Multi-facet filtering
  const filteredMissions = useMemo(() => {
    return scopedMissions.filter((m) => {
      if (selectedType && (m.mission_type || "").trim() !== selectedType) {
        return false;
      }

      if (selectedFilter !== "all") {
        if (selectedFilter === "daily") {
          const isDaily =
            m.mission_for === "daily" ||
            (!m.mission_for && (!m.from_date || !m.from_date.includes("T")));
          if (!isDaily) return false;
        } else if (selectedFilter === "hourly") {
          if (m.mission_for !== "hourly") return false;
        } else if (selectedFilter === "half_day") {
          if (m.mission_for !== "half_day") return false;
        }
      }

      if (selectedStatus !== "all") {
        const normStatus = (m.status || "").toLowerCase();
        const approvedByFlow = m.managed_by_global_approval && normStatus === "todo";
        if (selectedStatus === "approved" && !approvedByFlow && normStatus !== "approved" && normStatus !== "completed" && normStatus !== "done") {
          return false;
        }
        if (selectedStatus === "pending" && normStatus !== "pending" && normStatus !== "in_progress" && normStatus !== "pending_approval") {
          return false;
        }
        if (selectedStatus === "rejected" && normStatus !== "rejected" && normStatus !== "cancelled") {
          return false;
        }
        if (selectedStatus === "voided" && normStatus !== "voided") {
          return false;
        }
      }

      if (dateRange.start || dateRange.end) {
        const from = m.from_date || m.due_date || m.created_at;
        const to = m.to_date || from;
        if (from) {
          const fromStr = from.includes("T") ? from.split("T")[0] : from;
          const toStr = to ? (to.includes("T") ? to.split("T")[0] : to) : fromStr;
          if (dateRange.start && toStr < dateRange.start) {
            return false;
          }
          if (dateRange.end && fromStr > dateRange.end) {
            return false;
          }
        }
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const emp = m.employees as any;
        const empName = emp ? formatKhmerFullName(emp).toLowerCase() : "";
        const empCode = (emp?.employee_code || emp?.biometric_user_id || "").toLowerCase();
        const title = (m.title || "").toLowerCase();
        const desc = (m.description || "").toLowerCase();
        const mType = (m.mission_type || "").toLowerCase();

        return (
          empName.includes(q) ||
          empCode.includes(q) ||
          title.includes(q) ||
          desc.includes(q) ||
          mType.includes(q)
        );
      }

      return true;
    });
  }, [scopedMissions, selectedType, selectedFilter, selectedStatus, dateRange, search]);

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

  const handleVoidMission = useCallback(
    async (mission: MissionRecord) => {
      const confirmed = await confirmAction(
        appUiText("Are you sure you want to void this mission for {{value0}}?", { value0: ((mission.employees as any)?.first_name || "this employee") })
      );
      if (!confirmed) return;

      try {
        await updateMissionStatus(mission.id, "cancelled");
        toast.success(appUiText("Mission has been voided successfully"));
        loadData();
      } catch (err: any) {
        console.error("Failed to void mission:", err);
        toast.error(err?.message || appUiText("Failed to void mission"));
      }
    },
    [loadData]
  );

  const handleDeleteMission = useCallback(
    async (mission: MissionRecord) => {
      const empName = (mission.employees as any)?.first_name || "this employee";
      // Same right-side confirmation card as Change Status deletion.
      const confirmed = await confirmAction({
        title: appUiText("Delete this record?"),
        message: appUiText("Are you sure you want to delete this mission for {{value0}}? This action cannot be undone.", { value0: (empName) }),
        confirmLabel: appUiText("Delete"),
        tone: "danger",
        placement: "right",
      });
      if (!confirmed) return;

      try {
        await deleteMission(mission.id);
        toast.success(appUiText("Mission has been deleted successfully"));
        loadData();
      } catch (err: any) {
        console.error("Failed to delete mission:", err);
        toast.error(err?.message || appUiText("Failed to delete mission"));
      }
    },
    [loadData]
  );

  const handleExportExcel = useCallback(async () => {
    if (filteredMissions.length === 0) {
      toast.info(appUiText("No records to export"));
      return;
    }

    const headers = [
      "No",
      "Mission Type",
      "Employee Name",
      "Employee Code",
      "Department",
      "From Date",
      "To Date",
      "Duration",
      "Mission Subject",
      "Status",
    ];

    const rows = filteredMissions.map((m, idx) => {
      const emp = m.employees as any;
      const empName = emp ? formatKhmerFullName(emp) : "";
      const empCode = emp?.employee_code || emp?.biometric_user_id || "";
      const dept = emp?.department || "";
      const from = m.from_date || m.due_date || "";
      const to = m.to_date || m.due_date || "";
      const dur = m.mission_for || "daily";
      const subject = m.title || m.description || "";
      const status = m.status || "";

      return [
        idx + 1,
        m.mission_type || "Official Mission",
        empName, empCode, dept, from, to, dur, subject, status,
      ];
    });

    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, ...rows]), "Missions");
      await XLSX.writeFile(workbook, `missions_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(appUiText("Missions list exported successfully"));
    } catch {
      toast.error(appUiText("Failed to export records"));
    }
  }, [filteredMissions]);

  return {
    loading,
    search,
    setSearch,
    selectedType,
    setSelectedType,
    selectedFilter,
    setSelectedFilter,
    selectedStatus,
    setSelectedStatus,
    dateRange,
    missionTypes,
    filteredMissions,
    showCreateModal,
    setShowCreateModal,
    createMode,
    selectedMission,
    setSelectedMission,
    loadData,
    handleDateRangePreset,
    handleVoidMission,
    handleDeleteMission,
    handleExportExcel,
  };
}
