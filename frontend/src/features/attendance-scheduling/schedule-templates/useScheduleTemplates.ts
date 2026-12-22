import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  deleteLegacyScheduleTemplate,
  getAttendanceSetting,
  listLegacyScheduleTemplates,
  replaceScheduleTemplateAssignments,
  saveAttendanceSetting,
  scheduleTemplateErrorMessage,
  setScheduleTemplateStatus,
} from "@/features/attendance-scheduling/attendance-logs/services/attendanceSettingsService";
import { toast } from "@/components/Toast";
import type { ScheduleTemplate, ScheduleTemplateAssignmentPeriod } from "./types";
import { setMemoryCachedScheduleTemplates } from "@/features/attendance-scheduling/attendance-logs/utils/scheduleCache";
import { isUuid, withActiveTotals } from "./assignmentOwnership";

const STORAGE_KEY = "hrm_ops_schedule_templates_v1";

function mapLegacyRowToTemplate(row: any): ScheduleTemplate {
  const assignments = Array.isArray(row.schedule_template_assignments) ? row.schedule_template_assignments : [];
  const today = new Date().toISOString().slice(0, 10);
  const assignmentPeriods: ScheduleTemplateAssignmentPeriod[] = assignments
    .filter((a: any) => a?.employee_id && a?.effective_from)
    .map((a: any) => ({
      employee_id: String(a.employee_id),
      effective_from: String(a.effective_from).slice(0, 10),
      effective_to: a.effective_to ? String(a.effective_to).slice(0, 10) : null,
    }));
  const activeIds: string[] = assignmentPeriods.length > 0
    ? [...new Set(
      assignmentPeriods
        .filter((p) => p.effective_from <= today && (!p.effective_to || today <= p.effective_to))
        .map((p) => p.employee_id),
    )]
    : assignments.map((a: any) => String(a.employee_id));
  return {
    id: row.id,
    title: row.title,
    site_id: row.site_id,
    site_name: row.site_name || "All",
    days: row.days || {
      mon: row.monday || "OFF", tue: row.tuesday || "OFF", wed: row.wednesday || "OFF",
      thu: row.thursday || "OFF", fri: row.friday || "OFF", sat: row.saturday || "OFF", sun: row.sunday || "OFF",
    },
    total_employee: activeIds.length,
    assigned_employee_ids: activeIds,
    ...(assignmentPeriods.length > 0 ? { assignment_periods: assignmentPeriods } : {}),
    remark: row.remark || "",
    status: (row.status === "Disabled" ? "Disabled" : "Active") as "Active" | "Disabled",
    created_at: row.created_at,
  };
}

async function loadTemplatesFromAttendanceSetting(): Promise<ScheduleTemplate[]> {
  try {
    const stored = await getAttendanceSetting<ScheduleTemplate>("schedule_templates");
    return stored && stored.length > 0 ? stored : [];
  } catch (e) {
    console.warn("Failed to load schedule templates from DB:", e);
    return [];
  }
}

async function loadTemplatesFromLocalStorageCache(
  persistTemplatesToDb: (templates: ScheduleTemplate[]) => Promise<void>,
): Promise<ScheduleTemplate[]> {
  try {
    const local = localStorage.getItem(STORAGE_KEY);
    if (!local) return [];
    const parsed = JSON.parse(local);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    await persistTemplatesToDb(parsed);
    return parsed;
  } catch {
    return [];
  }
}

async function loadTemplatesFromLegacyDb(): Promise<ScheduleTemplate[]> {
  try {
    const dbRows = await listLegacyScheduleTemplates();
    if (!dbRows || dbRows.length === 0) return [];
    return dbRows.map((row: any) => mapLegacyRowToTemplate(row));
  } catch {
    return [];
  }
}

export function useScheduleTemplates(enabled: boolean = true) {
  const [templates, setTemplates] = useState<ScheduleTemplate[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [activeFormTemplate, setActiveFormTemplate] = useState<ScheduleTemplate | null | "new">(null);
  const templatesRef = useRef<ScheduleTemplate[]>([]);

  useEffect(() => {
    templatesRef.current = templates;
  }, [templates]);

  const persistTemplatesToDb = async (newTemplates: ScheduleTemplate[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newTemplates));
    } catch {
      // A full/blocked localStorage must not block the save.
    }
    await saveAttendanceSetting("schedule_templates", newTemplates);
  };

  const fetchTemplatesFromDb = useCallback(async () => {
    try {
      setLoading(true);
      let loaded = await loadTemplatesFromAttendanceSetting();
      if (loaded.length === 0) loaded = await loadTemplatesFromLocalStorageCache(persistTemplatesToDb);
      if (loaded.length === 0) loaded = await loadTemplatesFromLegacyDb();

      const normalized = withActiveTotals(loaded);
      setTemplates(normalized);
      templatesRef.current = normalized;
      setMemoryCachedScheduleTemplates(normalized);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // A full/blocked localStorage must not block loading.
      }
    } catch (err) {
      console.warn("Error fetching schedule templates:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void fetchTemplatesFromDb();
    const onUpdated = () => { void fetchTemplatesFromDb(); };
    window.addEventListener("schedule-templates-updated", onUpdated);
    return () => window.removeEventListener("schedule-templates-updated", onUpdated);
  }, [enabled, fetchTemplatesFromDb]);

  const handleSaveTemplate = useCallback(async (template: ScheduleTemplate) => {
    const prev = templatesRef.current;
    const idx = prev.findIndex((t) => t.id === template.id);
    const updated = idx >= 0 ? prev.map((t, i) => (i === idx ? template : t)) : [template, ...prev];
    const normalized = withActiveTotals(updated);

    setTemplates(normalized);
    templatesRef.current = normalized;
    setActiveFormTemplate(null);
    try {
      if (isUuid(template.id)) {
        await replaceScheduleTemplateAssignments(template.id, template.assigned_employee_ids, {
          effectiveFrom: template.effective_from,
          effectiveTo: template.effective_to ?? null,
        });
      }
      await persistTemplatesToDb(normalized);
      toast.success(appUiText("Schedule template saved to database"));
      await fetchTemplatesFromDb();
    } catch (error) {
      // Roll the optimistic update back so the screen matches the server.
      setTemplates(prev);
      templatesRef.current = prev;
      setMemoryCachedScheduleTemplates(prev);
      setActiveFormTemplate(template);
      toast.error(scheduleTemplateErrorMessage(error));
    }
  }, [fetchTemplatesFromDb]);

  const handleDeleteTemplate = useCallback(async (id: string) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete this schedule template?"))) return;
    const prev = templatesRef.current;
    const normalized = withActiveTotals(prev.filter((t) => t.id !== id));
    setTemplates(normalized);
    templatesRef.current = normalized;
    try {
      await persistTemplatesToDb(normalized);
      // Browser-minted `st-…` ids have no row; the setting above is their only store.
      if (isUuid(id)) await deleteLegacyScheduleTemplate(id);
      toast.success(appUiText("Schedule template deleted"));
    } catch (error) {
      setTemplates(prev);
      templatesRef.current = prev;
      toast.error(scheduleTemplateErrorMessage(error));
      return;
    }
    await fetchTemplatesFromDb();
  }, [fetchTemplatesFromDb]);


  const handleToggleStatus = useCallback(async (id: string) => {
    const prev = templatesRef.current;
    const target = prev.find((t) => t.id === id);
    if (!target) return;
    const nextStatus: "Active" | "Disabled" = target.status === "Active" ? "Disabled" : "Active";
    const updated = prev.map((t) => (t.id === id
      ? {
        ...t,
        status: nextStatus,
        assigned_employee_ids: nextStatus === "Disabled" ? [] : t.assigned_employee_ids,
        total_employee: nextStatus === "Disabled" ? 0 : t.total_employee,
      }
      : t));
    setTemplates(updated);
    templatesRef.current = updated;
    try {
      await persistTemplatesToDb(updated);
      if (nextStatus === "Disabled" && isUuid(id)) await setScheduleTemplateStatus(id, nextStatus);
      toast.success(appUiText("Status updated"));
    } catch (error) {
      setTemplates(prev);
      templatesRef.current = prev;
      toast.error(scheduleTemplateErrorMessage(error));
      return;
    }
    await fetchTemplatesFromDb();
  }, [fetchTemplatesFromDb]);

  const handleDuplicateTemplate = useCallback(async (template: ScheduleTemplate) => {
    const prev = templatesRef.current;
    // The copy starts without employees: copying them would immediately break
    // the one-template-per-employee rule.
    const dup: ScheduleTemplate = {
      ...template,
      id: `st-${Date.now()}`,
      title: `${template.title} (Copy)`,
      assigned_employee_ids: [],
      total_employee: 0,
      status: "Active",
      created_at: new Date().toISOString(),
    };
    const updated = [dup, ...prev];
    setTemplates(updated);
    templatesRef.current = updated;
    try {
      await persistTemplatesToDb(updated);
      toast.success(appUiText("Schedule template duplicated"));
    } catch (error) {
      setTemplates(prev);
      templatesRef.current = prev;
      toast.error(scheduleTemplateErrorMessage(error));
    }
  }, []);

  return {
    templates,
    loading,
    activeFormTemplate,
    setActiveFormTemplate,
    handleSaveTemplate,
    handleDeleteTemplate,
    handleToggleStatus,
    handleDuplicateTemplate,
    reloadTemplates: fetchTemplatesFromDb,
  };
}
