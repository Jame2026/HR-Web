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

  return {
    showCopyWeekModal,
    setShowCopyWeekModal,
    showWorkloadDrawer,
    setShowWorkloadDrawer,
    copyIncludeStaff,
    setCopyIncludeStaff,
    handleCopyWeekSchedule,
  };
}
