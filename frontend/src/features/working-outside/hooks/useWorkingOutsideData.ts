import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { filterOutsideRecords } from "./filterOutsideRecords";
import { useState, useEffect, useCallback, useMemo } from "react";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { getSubordinateEmployeeIds } from "@/lib/subordinateUtils";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service";
import { formatDMY } from "@/features/missions";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { fetchOutsideCheckoutContext, type OutsideCheckoutContext, fetchAllOutsideWork, deleteOutsideWork } from "../services/outsideWorkService";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

type WorkingOutsideSnapshot = { records: MissionRecord[]; checkoutContext: OutsideCheckoutContext | null };

const WORKING_OUTSIDE_SNAPSHOT_KEY = "working-outside";

export function useWorkingOutsideData() {
  const { isLineManager, isAdmin, isSuperAdmin, isEmployee, loading: permissionsLoading } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();

  const [initialSnapshot] = useState(() => readSessionSnapshot<WorkingOutsideSnapshot>(WORKING_OUTSIDE_SNAPSHOT_KEY));
  const [records, setRecords] = useState<MissionRecord[]>(() => initialSnapshot?.records ?? []);
  const [checkoutContext, setCheckoutContext] = useState<OutsideCheckoutContext | null>(
    () => initialSnapshot?.checkoutContext ?? null
  );
  const [loading, setLoading] = useState(() => !initialSnapshot);
  const [loadError, setLoadError] = useState<string | null>(null);
  const activeOutsideRecord = useMemo(() => {
    if (!myEmployee?.id) return null;
    return (records.find(t => t.assigned_to === myEmployee.id && t.work_status === "checked_in") as unknown as OutsideWorkRecord) || null;
  }, [records, myEmployee?.id]);

  const [searchQuery, setSearchQuery] = useState("");

  const isSupervisorOnly = Boolean(isLineManager && !isAdmin && !isSuperAdmin);

  const loadData = useCallback(async () => {
    if (!readSessionSnapshot<WorkingOutsideSnapshot>(WORKING_OUTSIDE_SNAPSHOT_KEY)) setLoading(true);
    setLoadError(null);
    try {
      const [data, context] = await Promise.allSettled([fetchAllOutsideWork(), fetchOutsideCheckoutContext()]);
      const previous = readSessionSnapshot<WorkingOutsideSnapshot>(WORKING_OUTSIDE_SNAPSHOT_KEY);
      const nextContext = context.status === 'fulfilled' ? context.value : null;
      if (data.status === 'fulfilled') {
        setRecords(data.value);
        writeSessionSnapshot<WorkingOutsideSnapshot>(WORKING_OUTSIDE_SNAPSHOT_KEY, { records: data.value, checkoutContext: nextContext });
      } else {
        // Keep whatever is on screen; a failed refresh must not look like "no records".
        setLoadError((data.reason as Error)?.message || appUiText("Failed to load working outside records"));
        if (previous) writeSessionSnapshot<WorkingOutsideSnapshot>(WORKING_OUTSIDE_SNAPSHOT_KEY, { ...previous, checkoutContext: nextContext });
      }
      setCheckoutContext(nextContext);
    } catch (err) {
      console.error("Failed to load working outside records:", err);
      setLoadError((err as Error)?.message || appUiText("Failed to load working outside records"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Visibility follows the role, not the branch switcher: the API already returns
  // every record for a global role and the caller's branch for a branch role. On top
  // of that, an employee sees only their own sessions and a line manager sees their
  // team's (the API scopes managers by branch, not by reporting line). Trimming by
  // the selected branch as well hid records a superadmin is allowed to see, which is
  // the "records are outside your branch" dead end.
  const scopedRecords = useMemo(() => {
    if (permissionsLoading) return [];
    if (!myEmployee) return records;
    if (isEmployee) return records.filter((m) => m.assigned_to === myEmployee.id);
    if (isLineManager) {
      const allEmployees = records.map((record) => record.employees).filter(Boolean) as any[];
      const subordinateIds = getSubordinateEmployeeIds(allEmployees, myEmployee, true);
      return records.filter((m) => m.assigned_to === myEmployee.id || subordinateIds.has(m.assigned_to));
    }
    return records;
  }, [records, permissionsLoading, isEmployee, isLineManager, myEmployee]);

  const filteredRecords = useMemo(
    () => filterOutsideRecords(scopedRecords, searchQuery).slice().sort((a, b) => {
      const ad = new Date(a.work_date || a.work_checked_in_at || a.from_date || a.created_at || 0).getTime();
      const bd = new Date(b.work_date || b.work_checked_in_at || b.from_date || b.created_at || 0).getTime();
      return ad - bd;
    }),
    [scopedRecords, searchQuery]
  );

  const handleExportExcel = useCallback(async () => {
    if (filteredRecords.length === 0) {
      toast.info(appUiText("No records to export"));
      return;
    }

    const sortedRecords = [...filteredRecords].sort((a, b) => {
      const ad = new Date(a.work_date || a.work_checked_in_at || a.from_date || a.created_at || 0).getTime();
      const bd = new Date(b.work_date || b.work_checked_in_at || b.from_date || b.created_at || 0).getTime();
      return ad - bd;
    });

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
      "Reason",
      "Location",
    ];

    const rows = sortedRecords.map((r, idx) => {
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
      const duration = r.work_checked_in_at && r.work_checked_out_at
        ? (() => {
            const ms = new Date(r.work_checked_out_at).getTime() - new Date(r.work_checked_in_at).getTime();
            if (ms < 0) return "—";
            const h = Math.floor(ms / 3600000);
            const m = Math.floor((ms % 3600000) / 60000);
            return `${h}h ${m}m`;
          })()
        : "—";
      const reason = (r as any).description || r.title || "—";
      const inLoc = (r as any).work_address || "";
      const outLoc = (r as any).work_check_out_address || "";
      const location = [inLoc && `In: ${inLoc}`, outLoc && `Out: ${outLoc}`].filter(Boolean).join(" | ") || "—";

      return [
        idx + 1,
        dateStr, empName, empCode, pos, div, dept,
        r.work_type || "Outside Work", checkIn, checkOut, duration, status,
        reason, location,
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
    loadError,
    activeOutsideRecord,
    checkoutContext,
    searchQuery,
    setSearchQuery,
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
