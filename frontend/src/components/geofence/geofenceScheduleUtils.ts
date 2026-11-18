import { zonedParts, zonedDayOfWeek } from "@/lib/date";
import type { WorkScheduleSettings } from "@/lib/workSchedule";
import type { BranchGeofence } from "./types";

export function toMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatMinToLabel(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function computeShiftEndMinutes(
  branch: BranchGeofence,
  scheduleSettings: WorkScheduleSettings
): number {
  const isSaturday = zonedDayOfWeek(new Date(), scheduleSettings.timezone) === 6;
  if (isSaturday) {
    return toMinutes(scheduleSettings.saturdayEndTime) || 12 * 60;
  }
  if (branch.work_end_time) {
    return toMinutes(branch.work_end_time);
  }
  return toMinutes(scheduleSettings.workEndTime) || 17 * 60;
}

export function resolveAutoCheckoutThreshold(
  branchId: string | null | undefined,
  endMinutes: number,
  scheduleRows: Array<{ key: string; value: string }>,
  locationId?: string | null,
): { isAutoCheckoutEnabled: boolean; thresholdMin: number } {
  const settingsMap: Record<string, string> = {};
  (scheduleRows || []).forEach((r) => {
    if (r.key) settingsMap[r.key] = r.value;
  });

  const autoCheckoutSetting = (branchId ? settingsMap[`bu_auto_checkout_enabled_${branchId}`] : undefined)
    ?? (locationId ? settingsMap[`site_auto_checkout_enabled_${locationId}`] : undefined)
    ?? settingsMap.auto_checkout_enabled;
  const isAutoCheckoutEnabled = autoCheckoutSetting !== "false";
  const configuredTimeStr = (branchId ? settingsMap[`bu_auto_checkout_time_${branchId}`] : undefined)
    || (locationId ? settingsMap[`site_auto_checkout_time_${locationId}`] : undefined)
    || settingsMap.auto_checkout_time;
  const thresholdMin = configuredTimeStr ? toMinutes(configuredTimeStr) : endMinutes + 60;
  return { isAutoCheckoutEnabled, thresholdMin };
}
