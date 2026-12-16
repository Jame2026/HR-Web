export const DEFAULT_ANNUAL_LEAVE_DAYS = 18;

export function parseAnnualLeaveDays(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  if (!/^\d{1,3}$/.test(text)) return undefined;
  const days = Number(text);
  return days >= 0 && days <= 365 ? days : undefined;
}
