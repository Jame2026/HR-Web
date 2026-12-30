/** Report periods, in the company's timezone. Weeks start on Monday. */
export const PERIODS = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["last-month", "Last month"],
  ["custom", "Custom range"],
] as const;

export type Period = (typeof PERIODS)[number][0];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function businessToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** `whole` runs weeks and months to their end, for plans that include future days. */
export function periodRange(period: string | null, today: string, from?: string | null, to?: string | null, whole = false) {
  const [year, month, day] = today.split("-").map(Number);
  const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  if (period === "today") return { period, from: today, to: today };
  if (period === "week") {
    const sinceMonday = (new Date(today).getUTCDay() + 6) % 7;
    return { period, from: iso(year, month - 1, day - sinceMonday), to: whole ? iso(year, month - 1, day - sinceMonday + 6) : today };
  }
  if (period === "last-month") return { period, from: iso(year, month - 2, 1), to: iso(year, month - 1, 0) };
  if (period === "custom" && ISO_DATE.test(from ?? "") && ISO_DATE.test(to ?? "") && from! <= to!) {
    return { period, from: from!, to: to! };
  }
  return { period: "month" as const, from: iso(year, month - 1, 1), to: whole ? iso(year, month, 0) : today };
}
