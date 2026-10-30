import { api } from "@/shared/lib/apiClient";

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

export const replaceScheduleTemplateAssignments = (templateId: string, employeeIds: string[]) =>
  api.put(`/attendance/schedule-templates/${templateId}/assignments`, { employeeIds });

export const deleteLegacyScheduleTemplate = (templateId: string) => api.delete(`/attendance/schedule-templates/${templateId}`);

export interface ScheduleMatrixData {
  employees: any[];
  attendance: any[];
  shifts: any[];
  shiftAssignments: any[];
  templateAssignments: any[];
}

export const getScheduleMatrix = (month: string) =>
  api.get<ScheduleMatrixData>(`/attendance/schedule-matrix?month=${encodeURIComponent(month)}`);
