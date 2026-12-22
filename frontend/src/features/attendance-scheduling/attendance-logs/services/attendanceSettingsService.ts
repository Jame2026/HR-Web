import { api, ApiClientError } from "@/shared/lib/apiClient";
import type { AttendanceScheduleOverride } from "../types";

export type AttendanceSettingKey = "schedule_templates" | "overtime_types";

/** Returns the stored JSON array for a setting, or null when unset or unreadable. */
export async function getAttendanceSetting<T = unknown>(key: AttendanceSettingKey): Promise<T[] | null> {
  const { value } = await api.get<{ value: string | null }>(`/attendance/settings/${key}`);
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const saveAttendanceSetting = (key: AttendanceSettingKey, value: unknown[]) =>
  api.put(`/attendance/settings/${key}`, { value });

export const listLegacyScheduleTemplates = () => api.get<any[]>("/attendance/schedule-templates");

export interface ScheduleAssignmentPeriodInput {
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

export const replaceScheduleTemplateAssignments = (
  templateId: string,
  employeeIds: string[],
  period?: ScheduleAssignmentPeriodInput,
) =>
  api.put(`/attendance/schedule-templates/${templateId}/assignments`, {
    employeeIds,
    ...(period?.effectiveFrom ? { effectiveFrom: period.effectiveFrom } : {}),
    ...(period?.effectiveTo !== undefined ? { effectiveTo: period.effectiveTo } : {}),
  });

export const setScheduleTemplateStatus = (templateId: string, status: "Active" | "Disabled") =>
  api.put(`/attendance/schedule-templates/${templateId}/status`, { status });

export const deleteLegacyScheduleTemplate = (templateId: string) => api.delete(`/attendance/schedule-templates/${templateId}`);

/** One employee that could not be saved because they already hold another template. */
export interface ScheduleTemplateConflict {
  employeeId: string;
  employee: string;
  templateId: string;
  template: string;
}

export function readScheduleTemplateConflicts(error: unknown): ScheduleTemplateConflict[] | null {
  if (!(error instanceof ApiClientError) || error.statusCode !== 409) return null;
  const conflicts = (error.details as { conflicts?: unknown } | undefined)?.conflicts;
  if (!Array.isArray(conflicts)) return null;
  const parsed = conflicts.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    if (typeof entry.employee !== "string" || typeof entry.template !== "string") return [];
    return [{
      employeeId: typeof entry.employeeId === "string" ? entry.employeeId : "",
      employee: entry.employee,
      templateId: typeof entry.templateId === "string" ? entry.templateId : "",
      template: entry.template,
    }];
  });
  return parsed.length > 0 ? parsed : null;
}

/** "Employee Chem Khoeur (EMP-001) is already assigned to template Day Shift" */
export function describeScheduleTemplateConflict(conflict: ScheduleTemplateConflict): string {
  return `Employee ${conflict.employee} is already assigned to template ${conflict.template}`;
}

/** The user-facing message for any failed assignment save. */
export function scheduleTemplateErrorMessage(error: unknown): string {
  const conflicts = readScheduleTemplateConflicts(error);
  if (conflicts) return conflicts.map(describeScheduleTemplateConflict).join("; ");
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "The schedule template could not be saved.";
}

export type ScheduleOverrideRecord = AttendanceScheduleOverride;

export type ScheduleOverrideAction =
  | { kind: "shift"; shiftId: string }
  | { kind: "off" }
  | { kind: "clear" };

export type ScheduleOverrideRequest =
  | { employeeId: string; date: string; kind: "shift"; shiftId: string }
  | { employeeId: string; date: string; kind: "off" }
  | { employeeId: string; date: string; kind: "clear" };

export interface ScheduleMatrixData {
  employees: any[];
  attendance: any[];
  shifts: any[];
  shiftAssignments: any[];
  templateAssignments: any[];
  scheduleOverrides?: ScheduleOverrideRecord[];
}

export const getScheduleMatrix = (month: string) =>
  api.get<ScheduleMatrixData>(`/attendance/schedule-matrix?month=${encodeURIComponent(month)}`);

export const setScheduleMatrixOverride = (input: ScheduleOverrideRequest) =>
  api.put<ScheduleOverrideRecord>("/attendance/schedule-matrix/override", input);
