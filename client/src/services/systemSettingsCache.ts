import { supabase } from "@/lib/supabase";
import { settingsFromRows, DEFAULT_WORK_SCHEDULE, type WorkScheduleSettings } from "@/lib/workSchedule";

let cachedSettings: WorkScheduleSettings | null = null;
let cachedRawRows: Array<{ key: string; value: string }> | null = null;
let pendingSettingsPromise: Promise<WorkScheduleSettings> | null = null;

export async function getCachedSystemScheduleSettings(): Promise<WorkScheduleSettings> {
  if (cachedSettings) return cachedSettings;
  if (pendingSettingsPromise) return pendingSettingsPromise;

  pendingSettingsPromise = (async () => {
    try {
      const { data } = await supabase.from("system_settings").select("key, value");
      cachedRawRows = data || [];
      cachedSettings = data ? settingsFromRows(data) : DEFAULT_WORK_SCHEDULE;
      return cachedSettings;
    } catch (err) {
      console.error("Failed to load system settings:", err);
      return DEFAULT_WORK_SCHEDULE;
    } finally {
      pendingSettingsPromise = null;
    }
  })();

  return pendingSettingsPromise;
}

export async function getCachedSystemSettingsRows(): Promise<Array<{ key: string; value: string }>> {
  if (cachedRawRows) return cachedRawRows;
  await getCachedSystemScheduleSettings();
  return cachedRawRows || [];
}

export function invalidateSystemSettingsCache() {
  cachedSettings = null;
  cachedRawRows = null;
  pendingSettingsPromise = null;
}
