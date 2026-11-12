import type { Holiday } from "./holidayTypes";

const holidayCache = new Map<number, Holiday[]>();

/**
 * Get holidays from the in-memory cache
 */
export function getCachedHolidays(year: number): Holiday[] | null {
  return holidayCache.get(year) || null;
}

/**
 * Save holidays to the in-memory cache
 */
export function saveCachedHolidays(year: number, holidays: Holiday[]): void {
  holidayCache.set(year, holidays);
}
