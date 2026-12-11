export type BrowseDatePreset = "today" | "last_week" | "this_week" | "last_month" | "this_month" | "custom_range";

/** Resolve presets from the company date, independently of the browser timezone. */
export function getBrowsePresetRange(preset: BrowseDatePreset, today: string) {
  if (preset === "custom_range") return null;
  const start = new Date(`${today}T00:00:00Z`);
  const end = new Date(start);
  if (preset === "this_week" || preset === "last_week") {
    start.setUTCDate(start.getUTCDate() - start.getUTCDay() - (preset === "last_week" ? 7 : 0));
    end.setTime(start.getTime());
    end.setUTCDate(end.getUTCDate() + 6);
  } else if (preset === "this_month" || preset === "last_month") {
    start.setUTCDate(1);
    if (preset === "last_month") start.setUTCMonth(start.getUTCMonth() - 1);
    end.setUTCFullYear(start.getUTCFullYear(), start.getUTCMonth() + 1, 0);
  }
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

/** Enumerate an inclusive calendar range without UTC conversion or DST drift. */
export function enumerateBrowseDates(start: string, end: string): string[] {
  const parse = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
  };
  const first = parse(start);
  const last = parse(end);
  if (!first || !last || first > last) return [];
  const dates: string[] = [];
  for (const day = new Date(first); day <= last; day.setUTCDate(day.getUTCDate() + 1)) {
    dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
}
