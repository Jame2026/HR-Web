import { getUiLocale } from "@/i18n/locale";
import type { MissionRecord, DateSegments } from "./types";
export { extractAllMedia, resolveOutsideMediaName } from "./outsideMedia";

export function formatDateDDMMYYYY(dateStr?: string | null): { date: string; weekday: string } {
  if (!dateStr) return { date: "--/--/----", weekday: "" };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { date: String(dateStr), weekday: "" };
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const weekday = d.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" }).toUpperCase();
  return { date: `${day}/${month}/${year}`, weekday };
}

export function parseDateSegments(dateStr?: string | null): DateSegments {
  if (!dateStr) return { weekday: "-", day: "--", monthYear: "" };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { weekday: "-", day: "--", monthYear: "" };
  return {
    weekday: d.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" }).toUpperCase(),
    day: String(d.getDate()),
    monthYear: d.toLocaleDateString(getUiLocale("en-US"), { month: "short", year: "numeric" }),
  };
}

export function formatTime(dateStr?: string | null): string {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString(getUiLocale("en-US"), { hour: "numeric", minute: "2-digit", hour12: true });
}

export function formatDuration(inStr?: string | null, outStr?: string | null): string {
  if (!inStr) return "--";
  const from = new Date(inStr).getTime();
  const to = outStr ? new Date(outStr).getTime() : Date.now();
  const diffMs = to - from;
  if (diffMs < 0) return "--";
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function getWorkType(r: MissionRecord): string {
  return r.work_type || r.mission_type || "Outside Work";
}

