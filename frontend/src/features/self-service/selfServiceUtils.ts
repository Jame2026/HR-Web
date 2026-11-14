import { getUiLocale } from "@/i18n/locale";
import { ATTENDANCE_STATUS_COLOR } from "./constants";

export const toYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const fmtHM = (hours: number) => {
  const h = Math.floor(hours);
  const m = Math.round((hours % 1) * 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

export const calcRecordMinutes = (
  clockIn: string | null,
  clockOut: string | null,
  breakStart = "12:00",
  breakEnd = "13:00"
) => {
  if (!clockIn || !clockOut) return 0;
  const [ih, im] = clockIn.split(":").map(Number);
  const [oh, om] = clockOut.split(":").map(Number);
  let span = (oh * 60 + om) - (ih * 60 + im);
  if (span < 0) span += 24 * 60;
  const [bsh, bsm] = breakStart.split(":").map(Number);
  const [beh, bem] = breakEnd.split(":").map(Number);
  const bStart = (bsh || 12) * 60 + (bsm || 0);
  const bEnd = (beh || 13) * 60 + (bem || 0);
  const inMin = ih * 60 + im;
  const outMin = oh * 60 + om;
  if (inMin < bStart && outMin > bEnd && span > (bEnd - bStart)) {
    span -= (bEnd - bStart);
  }
  return Math.max(0, span);
};

export const calcRecordHours = (
  clockIn: string | null,
  clockOut: string | null,
  hoursWorked?: number | null,
  breakStart = "12:00",
  breakEnd = "13:00"
) => {
  if (hoursWorked != null && Number(hoursWorked) > 0) {
    return Number(hoursWorked);
  }
  if (clockIn && clockOut) {
    return calcRecordMinutes(clockIn, clockOut, breakStart, breakEnd) / 60;
  }
  return 0;
};

export const fmtRecordHours = (
  clockIn: string | null,
  clockOut: string | null,
  hoursWorked?: number | null,
  breakStart = "12:00",
  breakEnd = "13:00"
) => {
  if (hoursWorked != null && Number(hoursWorked) > 0) {
    return fmtHM(Number(hoursWorked));
  }
  if (clockIn && clockOut) {
    const mins = calcRecordMinutes(clockIn, clockOut, breakStart, breakEnd);
    if (mins <= 0) return "—";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return "—";
};

export const fmtClock = (t: string) =>
  new Date(`2000-01-01T${t}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const getStatusColor = (status: string) =>
  ATTENDANCE_STATUS_COLOR[status] || "bg-muted text-foreground";

export const fmtTime = (t: string | null) =>
  t ? new Date(`2000-01-01T${t}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "--";

export const hoursBetween = (start: string | null, end: string | null) => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? mins / 60 : 0;
};

export const fmtDateLabel = (ymd: string) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString(getUiLocale("en-US"), { weekday: "short", month: "short", day: "numeric" });

export const rangesOverlap = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  aStart <= bEnd && bStart <= aEnd;

export const calcDays = (from: string, to: string) => {
  if (!from || !to) return 0;
  const d1 = new Date(from), d2 = new Date(to);
  return Math.max(1, Math.ceil((d2.getTime() - d1.getTime()) / 86400000) + 1);
};

export const formatExact = (ts: string) =>
  new Date(ts).toLocaleString(getUiLocale("en-US"), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const fmtDuration = (from: string, to: string | null) => {
  const ms = (to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime();
  if (ms < 0) return "--";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};
