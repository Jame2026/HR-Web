import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Shift } from "../types";
import { formatDate, calculateHours, getShiftEmployeeName } from "../utils";

interface UseShiftScheduleActionsProps {
  currentDate: Date;
  weekShifts: Shift[];
  filteredShifts: Shift[];
  assignments: any[];
  loadData: () => Promise<void>;
  navigateNext: () => void;
  setSubmitting: (v: boolean) => void;
}

export function useShiftScheduleActions({
  currentDate,
  weekShifts,
  filteredShifts,
  assignments,
  loadData,
  navigateNext,
  setSubmitting,
}: UseShiftScheduleActionsProps) {
  const [showCopyWeekModal, setShowCopyWeekModal] = useState(false);
  const [showWorkloadDrawer, setShowWorkloadDrawer] = useState(false);
  const [copyIncludeStaff, setCopyIncludeStaff] = useState(true);

  const handleCopyWeekSchedule = useCallback(async () => {
    if (weekShifts.length === 0) {
      toast(appUiText("Notice"), appUiText("No shifts scheduled in the current week to copy"), "info");
      return;
    }
    setSubmitting(true);
    try {
      const newShiftsPayload = weekShifts.map((sh) => ({
          sourceId: sh.id,
          name: sh.name,
          branch_id: sh.branch_id || null,
          department: sh.department || null,
          start_time: sh.start_time,
          end_time: sh.end_time,
          shift_date: sh.shift_date,
          capacity: sh.capacity,
          color: sh.color,
          notes: sh.notes,
        }));
      await api.post("/reference/managed-shifts/copy-week", { shifts: newShiftsPayload, assignments: copyIncludeStaff ? assignments.map((a) => ({ shift_id: a.shift_id, employee_id: a.employee_id })) : [] });

      toast(appUiText("Success"), appUiText("Copied {{value0}} shift(s) to next week!", { value0: (weekShifts.length) }), "success");
      setShowCopyWeekModal(false);
      navigateNext();
      await loadData();
    } catch (err: any) {
      console.error(err);
      toast(appUiText("Error"), "Failed to copy week schedule: " + err.message, "error");
    } finally {
      setSubmitting(false);
    }
  }, [weekShifts, copyIncludeStaff, assignments, navigateNext, setSubmitting, loadData]);

  const handleExportCSV = useCallback(() => {
    if (filteredShifts.length === 0) {
      toast(appUiText("Warning"), appUiText("No shifts to export in current filter"), "info");
      return;
    }

    const headers = ["Shift Date", "Shift Name", "Start Time", "End Time", "Duration (Hours)", "Department", "Branch", "Capacity", "Assigned Count", "Assigned Employees", "Notes"];
    const rows = filteredShifts.map((s) => {
      const shiftStaff = assignments
        .filter((a) => a.shift_id === s.id)
        .map((a) => getShiftEmployeeName(a.employee))
        .join("; ");
      const hours = calculateHours(s.start_time, s.end_time);

      return [
        `"${s.shift_date}"`,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.start_time}"`,
        `"${s.end_time}"`,
        hours,
        `"${(s.department || "").replace(/"/g, '""')}"`,
        `"${(s.branches?.name || "").replace(/"/g, '""')}"`,
        s.capacity,
        s.assignmentCount || 0,
        `"${shiftStaff.replace(/"/g, '""')}"`,
        `"${(s.notes || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `shift_schedule_${formatDate(currentDate)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast(appUiText("Success"), appUiText("Schedule exported to CSV"), "success");
  }, [filteredShifts, assignments, currentDate]);

  return {
    showCopyWeekModal,
    setShowCopyWeekModal,
    showWorkloadDrawer,
    setShowWorkloadDrawer,
    copyIncludeStaff,
    setCopyIncludeStaff,
    handleCopyWeekSchedule,
    handleExportCSV,
  };
}
