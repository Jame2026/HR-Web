import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import type { AttendanceRecord, Employee, NewRecordForm } from "../types";
import { attendanceCache } from "../services/attendanceCacheService";

/** Returns YYYY-MM from any date/datestring value */
function toYearMonth(date: string | Date | null | undefined): string {
  const d = date ? new Date(typeof date === "string" ? `${date}T00:00:00` : date) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

interface UseAttendanceMutationsProps {
  employees: Employee[];
  records?: AttendanceRecord[];
  todayYMD?: string;
  fetchData: () => Promise<void>;
  setSelectedRecord: React.Dispatch<React.SetStateAction<AttendanceRecord | null>>;
  setEditingRecord: React.Dispatch<React.SetStateAction<AttendanceRecord | null>>;
  selectedRecord: AttendanceRecord | null;
}

export function useAttendanceMutations({
  employees,
  records,
  todayYMD,
  fetchData,
  setSelectedRecord,
  setEditingRecord,
  selectedRecord,
}: UseAttendanceMutationsProps) {
  const { targetBranch } = useBranchScope();

  const [saving, setSaving] = useState(false);

  const recordPayload = (form: {
    employee_id: string;
    date: string;
    clock_in: string | null;
    clock_out: string | null;
    break_out?: string | null;
    break_in?: string | null;
    status: string;
    late_minutes?: number | null;
    notes: string | null;
    work_location_id?: string | null;
  }, employee?: Employee) => ({
    employee_id: form.employee_id,
    date: form.date,
    clock_in: form.clock_in || null,
    clock_out: form.clock_out || null,
    break_out: form.break_out || null,
    break_in: form.break_in || null,
    status: form.status,
    late_minutes: form.status === "late" ? form.late_minutes ?? 0 : 0,
    notes: form.notes ? form.notes.trim() : null,
    work_location_id: form.work_location_id || employee?.default_work_location_id || null,
  });

  const handleSaveNewRecord = useCallback(async (newRecord: NewRecordForm) => {
    if (!newRecord.employee_id || !newRecord.date || saving) return false;
    setSaving(true);

    try {
      await api.post("/attendance/records", recordPayload(newRecord, employees.find((e) => e.id === newRecord.employee_id)));
    } catch (err: any) {
      setSaving(false);
      toast("Error", err.message || "Failed to record attendance", "error");
      return false;
    }

    setSaving(false);
    toast("Attendance Logged", `Record added for ${newRecord.date}.`, "success");
    attendanceCache.invalidateAttendance(targetBranch);
    fetchData();
    return true;
  }, [employees, saving, targetBranch, fetchData]);

  const handleUpdateRecord = useCallback(async (editingRecord: AttendanceRecord) => {
    if (!editingRecord || saving) return false;
    setSaving(true);

    const employee = employees.find((e) => e.id === editingRecord.employee_id);
    const isPlaceholder = !editingRecord.id || (editingRecord.id as unknown as number) < 0;

    try {
      if (isPlaceholder) {
        // Virtual placeholder record with no entry in the database yet: create it
        await api.post("/attendance/records", recordPayload(editingRecord as any, employee));
        toast("Attendance Recorded", `Record created for ${editingRecord.date}.`, "success");
        setEditingRecord(null);
        if (selectedRecord && selectedRecord.id === editingRecord.id) setSelectedRecord(null);
      } else {
        await api.patch(`/attendance/records/${editingRecord.id}`, {
          clock_in: editingRecord.clock_in || null,
          clock_out: editingRecord.clock_out || null,
          break_out: editingRecord.break_out || null,
          break_in: editingRecord.break_in || null,
          status: editingRecord.status,
          late_minutes: editingRecord.status === "late" ? editingRecord.late_minutes : 0,
          notes: editingRecord.notes ? editingRecord.notes.trim() : null,
          work_location_id: editingRecord.work_location_id || employee?.default_work_location_id || null,
        });
        toast("Attendance Updated", "Changes saved successfully.", "success");
        setEditingRecord(null);
        if (selectedRecord && selectedRecord.id === editingRecord.id) setSelectedRecord(editingRecord);
      }
    } catch (err: any) {
      setSaving(false);
      toast("Error", err.message || "Failed to save attendance", "error");
      return false;
    }

    setSaving(false);
    attendanceCache.invalidateAttendance(targetBranch);
    fetchData();
    return true;
  }, [saving, employees, selectedRecord, targetBranch, setEditingRecord, setSelectedRecord, fetchData]);

  const handleDeleteRecord = useCallback(async (id: number | string) => {
    if (!id || (typeof id === "number" && id < 0)) {
      toast("Info", "This is an unsaved placeholder entry with no recorded attendance in the database to delete.", "info");
      return;
    }

    const rec = records?.find((r) => r.id === id) || (selectedRecord?.id === id ? selectedRecord : null);
    if (rec?.date) {
      const recDate = new Date(`${rec.date}T00:00:00`);
      const diffHours = (Date.now() - recDate.getTime()) / (1000 * 60 * 60);

      if (todayYMD && rec.date < todayYMD && diffHours > 24) {
        toast("Record Locked", "Attendance records older than 24 hours cannot be deleted or reset for re-checking in.", "error");
        return;
      }
    }

    if (!confirm("Delete this attendance record? The employee will be able to check in and out again for this working day.")) return;

    try {
      await api.delete(`/attendance/records/${id}`);
    } catch (err: any) {
      toast("Error", err.message || "Failed to delete record", "error");
      return;
    }
    toast("Record Deleted", "Attendance entry moved to Recycle Bin. The employee can now check in/out again today.", "success");
    setSelectedRecord(null);
    setEditingRecord(null);
    attendanceCache.invalidateAttendance(targetBranch);
    fetchData();
  }, [targetBranch, setSelectedRecord, setEditingRecord, fetchData, records, selectedRecord, todayYMD]);

  /**
   * Rebuilds a single employee's attendance for a given month by re-replaying
   * all biometric raw logs stored on the server. Call this after correcting an
   * employee's biometric_user_id (enroll ID) so that past punches are matched
   * and processed with the updated identity.
   */
  const handleRebuildBiometric = useCallback(async (employeeId: string, month: string) => {
    if (!employeeId || !month) return;
    if (!confirm(`Rebuild attendance from biometric logs for ${month}?\n\nThis will clear machine-derived punch fields for all days in this month that have stored raw logs, then re-replay the punches using the corrected enroll ID.\n\nManually entered records will not be affected.`)) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/attendance/rebuild-biometric", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ employeeId, month }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast("Rebuild Failed", json.message || "Server error during rebuild.", "error");
        return;
      }

      const { daysRebuilt, punchesReplayed } = json.data || {};
      if (!punchesReplayed) {
        toast("No Punches Found", `No stored biometric punches were found for ${month}. If the device just started syncing, wait a moment and try again.`, "info");
      } else {
        toast(
          "Attendance Rebuilt",
          `${punchesReplayed} punch${punchesReplayed !== 1 ? "es" : ""} replayed across ${daysRebuilt} day${daysRebuilt !== 1 ? "s" : ""} for ${month}.`,
          "success"
        );
        logActivity({
          module: "attendance",
          action: "updated",
          entityType: "attendance_record",
          actorName,
          actorRole: role?.name || "Staff",
          description: `Rebuilt biometric attendance for employee ${employeeId} — ${month}: ${punchesReplayed} punches, ${daysRebuilt} days`,
          branchId: targetBranch,
        });
        attendanceCache.invalidateAttendance(targetBranch);
        fetchData();
      }
    } catch (err: any) {
      toast("Rebuild Failed", err?.message || "Unexpected error.", "error");
    }
  }, [actorName, role?.name, targetBranch, fetchData]);

  return {
    saving,
    handleSaveNewRecord,
    handleUpdateRecord,
    handleDeleteRecord,
    handleRebuildBiometric,
  };
}
