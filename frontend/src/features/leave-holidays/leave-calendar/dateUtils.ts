import { getUiLocale } from "@/i18n/locale";
import { datePartsFromValue } from "@/lib/date";
export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatDateDisplay(dStr: string): string {
  const parts = datePartsFromValue(dStr);
  if (!parts) return dStr || "";
  const { y, m, d } = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export function formatDateShort(dStr: string): string {
  const parts = datePartsFromValue(dStr);
  if (!parts) return dStr || "";
  const { y, m, d } = parts;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
}

export function calculateDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  if (e < s) return 0;
  let count = 0;
  const cur = new Date(s);
  while (cur <= e) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function pageWindow(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "...")[] = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}
