import { api } from "@/shared/lib/apiClient";
import { todayYMD, DEFAULT_TIMEZONE } from "@/lib/date";

const inFlightSync = new Map<string, Promise<boolean>>();

export async function syncMultiDayOutsideWorkAttendance(
  employeeId: string,
  timezone: string = DEFAULT_TIMEZONE
): Promise<boolean> {
  if (!employeeId) return false;

  const syncKey = `${employeeId}_${todayYMD(timezone)}`;
  const existingSync = inFlightSync.get(syncKey);
  if (existingSync) return existingSync;

  const syncPromise = (async (): Promise<boolean> => {
    const result = await api.post<{ changed: boolean }>("/tasks/outside-work/sync-attendance", {});
    return result.changed;
  })().finally(() => {
    setTimeout(() => inFlightSync.delete(syncKey), 15000);
  });

  inFlightSync.set(syncKey, syncPromise);
  return syncPromise;
}
