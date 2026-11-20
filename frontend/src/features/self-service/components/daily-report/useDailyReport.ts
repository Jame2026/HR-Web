import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import type { WorkLog } from "./DailyReportEntryRow";
import { MONTHS, toYMD, hoursBetween, emptyForm } from "./dailyReportUtils";
import { recordTable } from "@/shared/api/recordTable";

export function useDailyReport(employeeId: string) {
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"day" | "week" | "month" | "year">("day");
  const [anchor, setAnchor] = useState(new Date());
  const [toast, setToast] = useState<{ type: string; message: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingLog, setEditingLog] = useState<WorkLog | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const showToast = (type: string, message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const year = anchor.getFullYear();

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const { data } = await recordTable("work_logs")
      .select("*")
      .eq("employee_id", employeeId)
      .is("deleted_at", null)
      .gte("log_date", `${year}-01-01`)
      .lte("log_date", `${year}-12-31`)
      .order("log_date", { ascending: true })
      .order("start_time", { ascending: true });
    setLogs(data || []);
    setLoading(false);
  }, [employeeId, year]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const shift = (delta: number) => {
    const d = new Date(anchor);
    if (view === "day") d.setDate(d.getDate() + delta);
    else if (view === "week") d.setDate(d.getDate() + delta * 7);
    else if (view === "month") d.setMonth(d.getMonth() + delta, 1);
    else d.setFullYear(d.getFullYear() + delta);
    setAnchor(d);
  };

  const openAdd = (date?: string) => {
    setEditingLog(null);
    setForm({ ...emptyForm, log_date: date || toYMD(anchor) });
    setShowModal(true);
  };

  const openEdit = (log: WorkLog) => {
    setEditingLog(log);
    setForm({
      log_date: log.log_date,
      start_time: log.start_time || "",
      end_time: log.end_time || "",
      activity: log.activity || "",
      notes: log.notes || "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.activity.trim()) {
      showToast("error", "Activity is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        employee_id: employeeId,
        log_date: form.log_date,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        activity: form.activity.trim(),
        notes: form.notes.trim() || null,
      };

      if (editingLog) {
        const { error } = await recordTable("work_logs").update(payload).eq("id", editingLog.id);
        if (error) throw error;
        showToast("success", "Entry updated");
      } else {
        const { error } = await recordTable("work_logs").insert(payload);
        if (error) throw error;
        showToast("success", "Entry added");
      }
      setShowModal(false);
      loadLogs();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingLog) return;
    if (!await confirmAction(appUiText("Delete this entry?"))) return;
    setSaving(true);
    try {
      const { error } = await recordTable("work_logs")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", editingLog.id);
      if (error) throw error;
      showToast("success", "Entry deleted");
      setShowModal(false);
      loadLogs();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to delete");
    } finally {
      setSaving(false);
    }
  };

  const todayStr = toYMD(new Date());
  const todayLogs = logs.filter((l) => l.log_date === todayStr);
  const todayHours = todayLogs.reduce((s, l) => s + hoursBetween(l.start_time, l.end_time), 0);

  const startOfWeek = new Date(anchor);
  startOfWeek.setDate(anchor.getDate() - anchor.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return toYMD(d);
  });
  const weekLogs = logs.filter((l) => weekDays.includes(l.log_date));
  const weekHours = weekLogs.reduce((s, l) => s + hoursBetween(l.start_time, l.end_time), 0);

  const currentYMD = toYMD(anchor);
  const dayLogs = logs.filter((l) => l.log_date === currentYMD);

  const monthPrefix = `${year}-${String(anchor.getMonth() + 1).padStart(2, "0")}`;
  const monthDays = Array.from(
    new Set(logs.filter((l) => l.log_date.startsWith(monthPrefix)).map((l) => l.log_date))
  ).sort();

  const monthSummary = MONTHS.map((name, i) => {
    const pfx = `${year}-${String(i + 1).padStart(2, "0")}`;
    const mLogs = logs.filter((l) => l.log_date.startsWith(pfx));
    const hours = mLogs.reduce((s, l) => s + hoursBetween(l.start_time, l.end_time), 0);
    return { label: name, entries: mLogs.length, hours: Math.round(hours * 10) / 10 };
  });

  return {
    logs,
    loading,
    view,
    setView,
    anchor,
    setAnchor,
    shift,
    toast,
    showModal,
    setShowModal,
    editingLog,
    form,
    setForm,
    saving,
    openAdd,
    openEdit,
    handleSave,
    handleDelete,
    todayLogs,
    todayHours,
    weekDays,
    weekLogs,
    weekHours,
    dayLogs,
    monthDays,
    monthSummary,
  };
}
