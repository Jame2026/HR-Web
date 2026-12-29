import type { BinItem } from "./types";

export const recordKey = (item: BinItem) => JSON.stringify([item.table, String(item.id)]);

export function timelineRecords(items: BinItem[]) {
  const seen = new Set<string>();
  return items.map(item => ({ item, time: Date.parse(item.deleted_at) }))
    .sort((a, b) => (b.time || 0) - (a.time || 0))
    .filter(({ item }) => {
      const key = recordKey(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

interface Group {
  key: string;
  time: string;
  user: string | null;
  items: BinItem[];
}

const timeZone = "Asia/Phnom_Penh";
const clock = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hour12: true });

// Rebuild from the entire visible prefix so a minute spanning pages stays one card.
export function timelineDays(records: ReturnType<typeof timelineRecords>, limit: number, locale = "en-GB") {
  const date = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "full" });
  const days = new Map<string, Group[]>();
  const groups = new Map<string, Group>();
  for (const { item, time } of records.slice(0, limit)) {
    const valid = Number.isFinite(time);
    // The API has no batch ID. Never infer a shared batch from missing metadata.
    const user = item.deleted_by?.trim() || null;
    const key = valid && user ? JSON.stringify([Math.floor(time / 60000), user]) : recordKey(item);
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    const heading = valid ? date.format(time) : "";
    const day = days.get(heading) ?? [];
    const group = { key, user, time: valid ? clock.format(time).toLowerCase() : "—", items: [item] };
    day.push(group);
    days.set(heading, day);
    groups.set(key, group);
  }
  return Array.from(days, ([heading, groups]) => ({ heading, groups }));
}
