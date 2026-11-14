import { getUiLocale } from "@/i18n/locale";
import { api } from "@/shared/lib/apiClient";
import { sendTelegramMessage } from "@/lib/telegramNotify";

interface AttendanceNotifyInput {
  employeeName: string;
  employeeId: string;
  type: "in" | "out";
  isException: boolean;
  exceptionMinutes?: number;
  // Optional extra detail folded into the Telegram card only — the in-app
  // notification row doesn't have room for it and doesn't need it, since
  // clicking that row already opens the record.
  date?: string; // "YYYY-MM-DD"
  time?: string; // "HH:MM" or "HH:MM:SS", company-timezone wall clock
  branchName?: string;
  department?: string;
  reason?: string;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatDateLabel(ymd?: string): string | null {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).toLocaleDateString(getUiLocale("en-US"), { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

function formatTimeLabel(hms?: string): string | null {
  if (!hms) return null;
  const [h, m] = hms.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

// Who receives the in-app notifications (per-role opt-in) and how often
// they fire (every clock event vs. only late/early exceptions) are both
// admin-configurable — see migration
// 20260821000000_attendance_checkin_notifications.sql, the "Receives
// attendance check-in / check-out notifications" role toggle in Admin
// Portal, and the scope select in Settings -> Notifications.
//
// Telegram (20260827000000_add_telegram_notifications.sql,
// telegram_notify_enabled) is intentionally NOT tied to that scope setting
// — it only ever posts for exceptions (late check-in / early checkout),
// regardless of whether the in-app scope is set to "all". The Telegram
// group is meant to flag problems, not mirror every routine check-in.
export async function notifyAttendanceEvent(input: AttendanceNotifyInput) {
  const { telegramEnabled } = await api.post<{ telegramEnabled: boolean }>("/attendance/notifications/event", {
    employeeId: input.employeeId,
    employeeName: input.employeeName,
    type: input.type,
    isException: input.isException,
    exceptionMinutes: input.exceptionMinutes,
  });
  const wantsTelegram = telegramEnabled && input.isException;
  if (!wantsTelegram) return;
  // Only post to Telegram when late or early (exceptions only)
  if (wantsTelegram && input.isException) {
    const appUrl = (import.meta.env.VITE_APP_URL || "https://hrsystem.opssolution.tech").replace(/\/$/, "");
    const label = input.type === "in" ? "Late Check-in" : "Early Checkout";
    const emoji = input.type === "in" ? "⏰" : "⚠️";

    const lines = [`${emoji} <b>${label}</b>`, "", `👤 <b>Employee:</b> ${escapeHtml(input.employeeName)}`];
    const dateLabel = formatDateLabel(input.date);
    const timeLabel = formatTimeLabel(input.time);
    if (dateLabel) lines.push(`📅 <b>Date:</b> ${dateLabel}`);
    if (timeLabel) lines.push(`🕒 <b>Time:</b> ${timeLabel}`);
    if (input.department) lines.push(`🗂 <b>Department:</b> ${escapeHtml(input.department)}`);
    if (input.branchName) lines.push(`🏢 <b>Branch:</b> ${escapeHtml(input.branchName)}`);
    if (input.reason?.trim()) lines.push(`📝 <b>Reason:</b> ${escapeHtml(input.reason.trim())}`);
    lines.push(
      `⚠️ <b>Status:</b> ${input.exceptionMinutes ?? 0} min ${input.type === "in" ? "late" : "early"}`
    );

    sendTelegramMessage(lines.join("\n"), { text: "Open in HR Nexus", url: `${appUrl}/attendance` }).catch((err) =>
      console.warn("Telegram attendance notify failed:", err)
    );
  }
}

export interface GeofenceEventInput {
  employeeName: string;
  employeeId: string;
  branchName: string;
  distanceMeters?: number;
  radiusMeters?: number;
  timeLabel?: string;
  type: "left_perimeter" | "returned_perimeter";
}

export async function notifyGeofenceEvent(input: GeofenceEventInput) {
  const isLeaving = input.type === "left_perimeter";
  const emoji = isLeaving ? "🚨" : "🏢";
  const label = isLeaving ? "GPS Alert: Left Workplace Perimeter" : "GPS Notice: Returned to Workplace";

  const lines = [
    `${emoji} <b>${label}</b>`,
    "",
    `👤 <b>Employee:</b> ${escapeHtml(input.employeeName)}`,
    `🏢 <b>Branch:</b> ${escapeHtml(input.branchName)}`,
  ];

  if (input.timeLabel) {
    lines.push(`🕒 <b>Time:</b> ${input.timeLabel}`);
  }
  if (isLeaving && input.distanceMeters) {
    lines.push(`📍 <b>Distance:</b> ~${Math.round(input.distanceMeters)}m from office (Geofence: ${input.radiusMeters || 100}m)`);
    lines.push(`⚠️ <b>Status:</b> Stepped outside company premises during active work hours`);
  } else if (!isLeaving) {
    lines.push(`✅ <b>Status:</b> Back inside company perimeter`);
  }

  const appUrl = (import.meta.env.VITE_APP_URL || "https://hrsystem.opssolution.tech").replace(/\/$/, "");
  sendTelegramMessage(lines.join("\n"), { text: "Open Attendance", url: `${appUrl}/attendance` }).catch((err) =>
    console.warn("Telegram geofence notify failed:", err)
  );
}

