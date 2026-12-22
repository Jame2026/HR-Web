import { api } from "@/shared/lib/apiClient";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";

let memoryCachedTemplates: ScheduleTemplate[] = [];
let hasFetchedTemplates = false;
let hasFetchedTemplatesFromServer = false;
let pendingTemplatesPromise: Promise<ScheduleTemplate[]> | null = null;

let memoryCachedShifts: ManagedShift[] = [];
let hasFetchedShifts = false;
let pendingShiftsPromise: Promise<ManagedShift[]> | null = null;


export function setMemoryCachedScheduleTemplates(templates: ScheduleTemplate[]) {
  if (Array.isArray(templates)) {
    memoryCachedTemplates = templates;
    hasFetchedTemplates = true;
  }
}

export function invalidateScheduleTemplatesCache() {
  memoryCachedTemplates = [];
  hasFetchedTemplates = false;
  hasFetchedTemplatesFromServer = false;
  pendingTemplatesPromise = null;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem("hrm_ops_schedule_templates_v1");
    } catch {
      // ignore localStorage errors
    }
    window.dispatchEvent(new CustomEvent("schedule-templates-updated"));
  }
}

export function getCachedScheduleTemplates(): ScheduleTemplate[] {
  if (hasFetchedTemplates || memoryCachedTemplates.length > 0) return memoryCachedTemplates;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("hrm_ops_schedule_templates_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCachedTemplates = parsed;
          hasFetchedTemplates = true;
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return [];
}

export async function getOrFetchScheduleTemplates(options?: { force?: boolean }): Promise<ScheduleTemplate[]> {
  if (!options?.force && hasFetchedTemplatesFromServer) return memoryCachedTemplates;
  if (pendingTemplatesPromise) return pendingTemplatesPromise;

  pendingTemplatesPromise = (async () => {
    try {
      // 1. Try system_settings key "schedule_templates"
      const sysData = await api.get<{ value: string | null }>("/attendance/settings/schedule_templates").catch(() => null);

      if (sysData?.value) {
        try {
          const parsed = typeof sysData.value === "string" ? JSON.parse(sysData.value) : sysData.value;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMemoryCachedScheduleTemplates(parsed);
            try {
              localStorage.setItem("hrm_ops_schedule_templates_v1", JSON.stringify(parsed));
            } catch {
              // ignore localStorage write errors
            }
            hasFetchedTemplates = true;
            hasFetchedTemplatesFromServer = true;
            return parsed;
          }
        } catch {
          // ignore JSON parse errors
        }
      }

      // 2. Fallback to schedule_templates table
      const dbRows = await api.get<any[]>("/attendance/schedule-templates").catch(() => [] as any[]);

      if (dbRows && dbRows.length > 0) {
        const today = new Date().toISOString().slice(0, 10);
        const loaded: ScheduleTemplate[] = dbRows.map((row: any) => {
          const assignments = Array.isArray(row.schedule_template_assignments) ? row.schedule_template_assignments : [];
          const assignmentPeriods = assignments
            .filter((a: any) => a?.employee_id && a?.effective_from)
            .map((a: any) => ({
              employee_id: String(a.employee_id),
              effective_from: String(a.effective_from).slice(0, 10),
              effective_to: a.effective_to ? String(a.effective_to).slice(0, 10) : null,
            }));
          const assignedIds: string[] = assignmentPeriods.length > 0
            ? [...new Set(
              assignmentPeriods
                .filter((p: { effective_from: string; effective_to: string | null }) => p.effective_from <= today && (!p.effective_to || today <= p.effective_to))
                .map((p: { employee_id: string }) => p.employee_id),
            )]
            : assignments.map((a: any) => String(a.employee_id));
          return {
            id: row.id,
            title: row.title,
            site_id: row.site_id,
            site_name: row.site_name || "All",
            days: row.days || {
              mon: row.monday || "OFF",
              tue: row.tuesday || "OFF",
              wed: row.wednesday || "OFF",
              thu: row.thursday || "OFF",
              fri: row.friday || "OFF",
              sat: row.saturday || "OFF",
              sun: row.sunday || "OFF",
            },
            total_employee: assignedIds.length,
            assigned_employee_ids: assignedIds,
            ...(assignmentPeriods.length > 0 ? { assignment_periods: assignmentPeriods } : {}),
            remark: row.remark || "",
            status: (row.status === "Disabled" ? "Disabled" : "Active") as "Active" | "Disabled",
            created_at: row.created_at,
          };
        });
        setMemoryCachedScheduleTemplates(loaded);
        try {
          localStorage.setItem("hrm_ops_schedule_templates_v1", JSON.stringify(loaded));
        } catch {
          // ignore localStorage write errors
        }
        hasFetchedTemplates = true;
        hasFetchedTemplatesFromServer = true;
        return loaded;
      }
      hasFetchedTemplates = true;
      hasFetchedTemplatesFromServer = true;
      return [];
    } catch (err) {
      console.warn("Failed to fetch schedule templates:", err);
      return [];
    } finally {
      pendingTemplatesPromise = null;
    }
  })();

  return pendingTemplatesPromise;
}

export async function getOrFetchShifts(): Promise<ManagedShift[]> {
  if (hasFetchedShifts || memoryCachedShifts.length > 0) return memoryCachedShifts;
  if (pendingShiftsPromise) return pendingShiftsPromise;

  pendingShiftsPromise = (async () => {
    try {
      const data = await api.get<ManagedShift[]>("/reference/shifts");
      memoryCachedShifts = data || [];
      hasFetchedShifts = true;
      return memoryCachedShifts;
    } catch (err) {
      console.warn("Failed to fetch shifts:", err);
      return [];
    } finally {
      pendingShiftsPromise = null;
    }
  })();

  return pendingShiftsPromise;
}
