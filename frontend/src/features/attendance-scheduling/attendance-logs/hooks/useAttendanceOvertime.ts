import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect } from "react";
import { toast } from "@/components/Toast";
import type { OvertimeRecord } from "../types/overtimeTypes";
import { fetchOvertimeRecords, updateOvertimeStatus, deleteOvertimeRecord } from "../services/overtimeService";
import { exportOvertimeCSV } from "../exports/exportOvertimeCSV";

interface UseAttendanceOvertimeProps {
  targetBranch?: string | null;
  myEmployeeId?: string | null;
  canViewAll?: boolean;
  canAccessOvertime?: boolean;
}

export function useAttendanceOvertime({
  targetBranch,
  myEmployeeId,
  canViewAll,
  canAccessOvertime = true,
}: UseAttendanceOvertimeProps) {
  const [showOvertimeForm, setShowOvertimeForm] = useState(false);
  const [formMode, setFormMode] = useState<"direct" | "request" | "request_for">("direct");
  const [showOvertimeSettings, setShowOvertimeSettings] = useState(false);
  const [activeMainTab, setActiveMainTab] = useState<"attendance" | "overtime">("attendance");
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);
  const [otLoading, setOtLoading] = useState(false);

  // Auto fallback to attendance tab if user does not have permission
  useEffect(() => {
    if (!canAccessOvertime && activeMainTab === "overtime") {
      setActiveMainTab("attendance");
    }
  }, [canAccessOvertime, activeMainTab]);

  const fetchOvertime = useCallback(async () => {
    if (!canAccessOvertime) {
      setOvertimeRecords([]);
      return;
    }
    setOtLoading(true);
    try {
      const records = await fetchOvertimeRecords(
        canViewAll ? targetBranch : null,
        canViewAll ? null : myEmployeeId
      );
      setOvertimeRecords(records);
    } finally {
      setOtLoading(false);
    }
  }, [targetBranch, myEmployeeId, canViewAll, canAccessOvertime]);

  useEffect(() => {
    if (!canAccessOvertime) return;

    fetchOvertime();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchOvertime();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [fetchOvertime, canAccessOvertime]);

  const handleApprove = useCallback(async (id: string) => {
    const ok = await updateOvertimeStatus(id, "approved", myEmployeeId);
    if (ok) {
      toast(appUiText("Success"), appUiText("Overtime request approved"), "success");
      fetchOvertime();
    } else {
      toast(appUiText("Error"), appUiText("Failed to approve overtime"), "error");
    }
  }, [myEmployeeId, fetchOvertime]);

  const handleReject = useCallback(async (id: string) => {
    const reason = window.prompt("Reason for rejecting overtime (optional):") || undefined;
    const ok = await updateOvertimeStatus(id, "rejected", myEmployeeId, reason);
    if (ok) {
      toast(appUiText("Success"), appUiText("Overtime request rejected"), "success");
      fetchOvertime();
    } else {
      toast(appUiText("Error"), appUiText("Failed to reject overtime"), "error");
    }
  }, [myEmployeeId, fetchOvertime]);

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm(appUiText("Are you sure you want to delete this overtime record?"))) return;
    const ok = await deleteOvertimeRecord(id);
    if (ok) {
      toast(appUiText("Success"), appUiText("Overtime record deleted"), "success");
      fetchOvertime();
    } else {
      toast(appUiText("Error"), appUiText("Failed to delete overtime record"), "error");
    }
  }, [fetchOvertime]);

  const handleExport = useCallback(() => {
    exportOvertimeCSV(overtimeRecords);
  }, [overtimeRecords]);

  const handleCreateNew = useCallback(() => {
    if (!canAccessOvertime) return;
    setFormMode("direct");
    setShowOvertimeForm(true);
  }, [canAccessOvertime]);

  const handleCreateRequest = useCallback(() => {
    if (!canAccessOvertime) return;
    setFormMode("request");
    setShowOvertimeForm(true);
  }, [canAccessOvertime]);

  const handleCreateRequestFor = useCallback(() => {
    if (!canAccessOvertime) return;
    setFormMode("request_for");
    setShowOvertimeForm(true);
  }, [canAccessOvertime]);

  const handleOpenSettings = useCallback(() => {
    if (!canAccessOvertime) return;
    setShowOvertimeSettings(true);
  }, [canAccessOvertime]);

  return {
    showOvertimeForm, setShowOvertimeForm, formMode, setFormMode,
    showOvertimeSettings, setShowOvertimeSettings,
    activeMainTab, setActiveMainTab, overtimeRecords, otLoading, fetchOvertime,
    handleApprove, handleReject, handleDelete, handleExport,
    handleCreateNew, handleCreateRequest, handleCreateRequestFor, handleOpenSettings,
  };
}
