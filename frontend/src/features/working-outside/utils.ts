import { getUiLocale } from "@/i18n/locale";
import type { MissionRecord, DateSegments, MediaItemNormalized } from "./types";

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
  return r.mission_type || r.title || "Remotely working";
}

export function extractAllMedia(record: MissionRecord): MediaItemNormalized[] {
  const items: MediaItemNormalized[] = [];
  const add = (url: unknown, name?: string, type?: string) => {
    if (typeof url !== "string" || !url.trim()) return;
    const cleanUrl = url.trim();
    if (items.some((i) => i.url === cleanUrl)) return;
    const isVid = type === "video" || /\.(mp4|mov|webm|avi|m4v)(\?.*)?$/i.test(cleanUrl);
    items.push({ url: cleanUrl, name: name || "Media attachment", type: isVid ? "video" : "image" });
  };

  if (record.work_image_url) add(record.work_image_url, "Check-in Photo");
  if (record.work_check_out_image_url) add(record.work_check_out_image_url, "Check-out Photo");

  const parseMediaArray = (val: unknown) => {
    if (!val) return;
    let arr = val;
    if (typeof arr === "string") {
      try { arr = JSON.parse(arr); } catch { return; }
    }
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (typeof item === "string") add(item);
        else if (item && typeof item === "object") add(item.url, item.name, item.type);
      }
    }
  };

  parseMediaArray(record.work_media_urls);
  parseMediaArray(record.work_check_out_media_urls);
  return items;
}

