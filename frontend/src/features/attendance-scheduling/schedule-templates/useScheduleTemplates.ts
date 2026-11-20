import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  deleteLegacyScheduleTemplate,
  getAttendanceSetting,
  listLegacyScheduleTemplates,
  replaceScheduleTemplateAssignments,
  saveAttendanceSetting,
} from "@/features/attendance-scheduling/attendance-logs/services/attendanceSettingsService";
import { toast } from "@/components/Toast";
import type { ScheduleTemplate } from "./types";
import { setMemoryCachedScheduleTemplates } from "@/features/attendance-scheduling/attendance-logs/utils/scheduleCache";

const STORAGE_KEY = "hrm_ops_schedule_templates_v1";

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
      // ignore localStorage errors
    }

    try {
      await saveAttendanceSetting("schedule_templates", newTemplates);
    } catch (err) {
      console.warn("Failed to persist schedule templates to DB:", err);
    }
  };

  const fetchTemplatesFromDb = useCallback(async () => {
    try {
      setLoading(true);
      let loaded: ScheduleTemplate[] = [];

      try {
        const stored = await getAttendanceSetting<ScheduleTemplate>("schedule_templates");
        if (stored && stored.length > 0) loaded = stored;
      } catch (e) {
        console.warn("Failed to load schedule templates from DB:", e);
      }

      if (loaded.length === 0) {
        try {
          const local = localStorage.getItem(STORAGE_KEY);
          if (local) {
            const parsed = JSON.parse(local);
            if (Array.isArray(parsed) && parsed.length > 0) {
              loaded = parsed;
              persistTemplatesToDb(loaded);
            }
          }
        } catch {
          // ignore localStorage errors
        }
      }

      if (loaded.length === 0) {
        try {
          const dbRows = await listLegacyScheduleTemplates();

          if (dbRows && dbRows.length > 0) {
            dbRows.forEach((row: any) => {
              const assignedIds = (row.schedule_template_assignments || []).map((a: any) => a.employee_id);
              loaded.push({
                id: row.id,
                title: row.title,
                site_id: row.site_id,
                site_name: row.site_name || "All",
                days: row.days || {
                  mon: row.monday || "OFF", tue: row.tuesday || "OFF", wed: row.wednesday || "OFF",
                  thu: row.thursday || "OFF", fri: row.friday || "OFF", sat: row.saturday || "OFF", sun: row.sunday || "OFF",
                },
                total_employee: assignedIds.length,
                assigned_employee_ids: assignedIds,
                remark: row.remark || "",
                status: (row.status === "Disabled" ? "Disabled" : "Active") as "Active" | "Disabled",
                created_at: row.created_at,
              });
            });
          }
        } catch {
          // ignore db fetch errors
        }
      }

      setTemplates(loaded);
      templatesRef.current = loaded;
      setMemoryCachedScheduleTemplates(loaded);
    } catch (err) {
      console.warn("Error fetching schedule templates:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      fetchTemplatesFromDb();
    }
  }, [enabled, fetchTemplatesFromDb]);

  const handleSaveTemplate = useCallback(async (template: ScheduleTemplate) => {
    const prev = templatesRef.current;
    const idx = prev.findIndex((t) => t.id === template.id);
    const updated = idx >= 0 ? prev.map((t, i) => (i === idx ? template : t)) : [template, ...prev];
    setTemplates(updated);
    templatesRef.current = updated;
    setActiveFormTemplate(null);
    toast.success(appUiText("Schedule template saved to database"));
    await persistTemplatesToDb(updated);
    try {
      await replaceScheduleTemplateAssignments(template.id, template.assigned_employee_ids || []);
    } catch {
      // ignore assignment errors
    }
  }, []);

  const handleDeleteTemplate = useCallback(async (id: string) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete this schedule template?"))) return;
    const prev = templatesRef.current;
    const updated = prev.filter((t) => t.id !== id);
    setTemplates(updated);
    templatesRef.current = updated;
    toast.success(appUiText("Schedule template deleted"));
    await persistTemplatesToDb(updated);
    try {
      await deleteLegacyScheduleTemplate(id);
    } catch {
      // ignore delete errors
    }
  }, []);

  const handleToggleStatus = useCallback(async (id: string) => {
    const prev = templatesRef.current;
    const updated: ScheduleTemplate[] = prev.map((t) =>
      t.id === id ? { ...t, status: (t.status === "Active" ? "Disabled" : "Active") as "Active" | "Disabled" } : t
    );
    setTemplates(updated);
    templatesRef.current = updated;
    toast.success(appUiText("Status updated"));
    await persistTemplatesToDb(updated);
  }, []);

  const handleDuplicateTemplate = useCallback(async (template: ScheduleTemplate) => {
    const dup: ScheduleTemplate = {
      ...template,
      id: `st-${Date.now()}`,
      title: `${template.title} (Copy)`,
      created_at: new Date().toISOString(),
    };
    const prev = templatesRef.current;
    const updated = [dup, ...prev];
    setTemplates(updated);
    templatesRef.current = updated;
    toast.success(appUiText("Schedule template duplicated"));
    await persistTemplatesToDb(updated);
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
