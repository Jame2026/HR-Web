import { supabase } from "@/lib/supabase";
import { zonedTimeToInstant } from "@/lib/date";
import { computeHoursWorked, type WorkScheduleSettings } from "@/lib/workSchedule";
import type { BranchGeofence, GeofenceAlertState } from "./types";
import { formatMinToLabel } from "./geofenceScheduleUtils";

export async function executeAutoCheckout({
  todayRecord,
  today,
  autoCheckoutThresholdMin,
  endMinutes,
  scheduleSettings,
  branch,
}: {
  todayRecord: { id: string; clock_in: string | null; notes: string | null };
  today: string;
  autoCheckoutThresholdMin: number;
  endMinutes: number;
  scheduleSettings: WorkScheduleSettings;
  branch: BranchGeofence;
}): Promise<GeofenceAlertState> {
  const autoH = Math.floor(autoCheckoutThresholdMin / 60) % 24;
  const autoM = autoCheckoutThresholdMin % 60;
  const autoCheckoutTimeStr = `${String(autoH).padStart(2, "0")}:${String(autoM).padStart(2, "0")}:00`;

  const shiftEndLabel = formatMinToLabel(endMinutes);
  const autoCheckoutLabel = formatMinToLabel(autoCheckoutThresholdMin);
  const siteBreakStart = branch.break_start_time?.slice(0, 5) || scheduleSettings.breakStartTime;
  const siteBreakEnd = branch.break_end_time?.slice(0, 5) || scheduleSettings.breakEndTime;

  const [ciH, ciM, ciS] = (todayRecord.clock_in || "08:00:00").split(":").map(Number);
  const clockInInstant = zonedTimeToInstant(today, ciH, ciM, ciS, scheduleSettings.timezone);
  const clockOutInstant = zonedTimeToInstant(today, autoH, autoM, 0, scheduleSettings.timezone);
  const hoursWorked = computeHoursWorked(clockInInstant, clockOutInstant, siteBreakStart, siteBreakEnd);

  const autoNote = todayRecord.notes
    ? `${todayRecord.notes}\nAuto checkout at ${autoCheckoutLabel} (forgot to check out at ${shiftEndLabel})`
    : `Auto checkout at ${autoCheckoutLabel} (forgot to check out at ${shiftEndLabel})`;

  await supabase.from("attendance_records").update({
    clock_out: autoCheckoutTimeStr,
    hours_worked: hoursWorked,
    notes: autoNote,
  }).eq("id", todayRecord.id);

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification("Automatic Checkout Completed", {
      body: `Your shift was automatically closed at ${autoCheckoutLabel}.`,
      icon: "/favicon.png",
    });
  }

  return {
    mode: "auto_checkout",
    title: "Automatic Checkout Completed",
    message: `You were automatically checked out at ${autoCheckoutLabel} because checkout at ${shiftEndLabel} was missed.`,
  };
}
