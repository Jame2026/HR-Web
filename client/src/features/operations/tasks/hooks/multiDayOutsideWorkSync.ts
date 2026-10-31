import { api } from "@/shared/lib/apiClient";

/** The server derives the employee and timezone from the authenticated session and stored settings. */
export async function syncMultiDayOutsideWorkAttendance(_employeeId: string, _timezone?: string): Promise<boolean> {
  try {
    const result = await api.post<{ changed: boolean }>("/tasks/outside-work/sync-attendance", {});
    return result.changed;
  } catch {
    return false;
  }
}
