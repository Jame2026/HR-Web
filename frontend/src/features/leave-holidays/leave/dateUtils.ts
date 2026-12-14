import { datePartsFromValue } from "@/lib/date";

export function formatDate(dateStr: string): string {
  const parts = datePartsFromValue(dateStr);
  if (!parts) return dateStr || "—";
  const { y, m, d } = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export function formatDateShort(dateStr: string): string {
  const parts = datePartsFromValue(dateStr);
  if (!parts) return dateStr || "—";
  const { y, m, d } = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

// "4 days (04/12/2026 - 07/12/2026)", or a single date when the range is one day.
export function formatLeaveDateRange(startDate: string, endDate: string): string {
  const start = formatDateShort(startDate);
  const end = formatDateShort(endDate);
  return !endDate || start === end ? start : `${start} - ${end}`;
}

export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function calculateDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  if (e < s) return 0;
  return Math.max(Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1, 1);
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const a0 = aStart.slice(0, 10);
  const a1 = aEnd.slice(0, 10);
  const b0 = bStart.slice(0, 10);
  const b1 = bEnd.slice(0, 10);
  return a0 <= b1 && b0 <= a1;
}

export function pageWindow(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "...")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}
