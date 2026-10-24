import { supabase } from "@/lib/supabase";
import type { Holiday } from "./holidayTypes";
import { CAMBODIA_HOLIDAYS_FALLBACK } from "./holidayFallbacks";
import { getCachedHolidays, saveCachedHolidays } from "./holidayCache";
import { fetchCambodiaHolidaysFromApi } from "./holidayApi";

const holidayMemoryCache = new Map<string, { data: Holiday[]; timestamp: number }>();
const inflightHolidays = new Map<string, Promise<Holiday[]>>();

/**
 * Clear cached holidays (e.g. after sync or mutation)
 */
export function invalidateHolidaysCache() {
  holidayMemoryCache.clear();
  yearHolidaysCache.clear();
}

// In-memory cache for the entire year's holidays
const yearHolidaysCache = new Map<number, { data: Holiday[]; timestamp: number }>();
let inflightYearPromise = new Map<number, Promise<Holiday[]>>();

function filterHolidaysByBranch(holidays: Holiday[], branchId?: string | null): Holiday[] {
  if (!branchId || branchId === "all") {
    return holidays;
  }
  return holidays.filter((h) => !h.branch_id || h.branch_id === branchId);
}

/**
 * Load holidays for a specific year from Supabase, local cache, or Cambodia API
 */
export async function getHolidaysForYear(year: number, branchId?: string | null): Promise<Holiday[]> {
  const cachedYearEntry = yearHolidaysCache.get(year);
  if (cachedYearEntry && Date.now() - cachedYearEntry.timestamp < 120000) {
    return filterHolidaysByBranch(cachedYearEntry.data, branchId);
  }

  let yearPromise = inflightYearPromise.get(year);
  if (!yearPromise) {
    yearPromise = (async () => {
      try {
        const { data, error } = await supabase
          .from("holidays")
          .select("*")
          .eq("year", year)
          .is("deleted_at", null)
          .order("date", { ascending: true });

        if (!error && data && data.length > 0) {
          yearHolidaysCache.set(year, { data: data as Holiday[], timestamp: Date.now() });
          saveCachedHolidays(year, data as Holiday[]);
          return data as Holiday[];
        }
      } catch (err) {
        console.warn(`[HolidaysService] Supabase read failed, checking fallback:`, err);
      }

      const cached = getCachedHolidays(year);
      if (cached && cached.length > 0) {
        yearHolidaysCache.set(year, { data: cached, timestamp: Date.now() });
        return cached;
      }

      try {
        const apiData = await fetchCambodiaHolidaysFromApi(year);
        if (apiData && apiData.length > 0) {
          yearHolidaysCache.set(year, { data: apiData, timestamp: Date.now() });
          saveCachedHolidays(year, apiData);
          return apiData;
        }
      } catch (err) {
        console.warn(`[HolidaysService] API read failed, using hardcoded fallback:`, err);
      }

      const fallback = (CAMBODIA_HOLIDAYS_FALLBACK[year] || []).map((h) => ({
        ...h,
        id: `fallback-${h.date}`,
        created_at: new Date().toISOString(),
      })) as Holiday[];
      yearHolidaysCache.set(year, { data: fallback, timestamp: Date.now() });
      return fallback;
    })().finally(() => {
      inflightYearPromise.delete(year);
    });

    inflightYearPromise.set(year, yearPromise);
  }

  const allHolidays = await yearPromise;
  return filterHolidaysByBranch(allHolidays, branchId);
}



/**
 * Load holidays across a date range (handles cross-year periods)
 */
export async function getHolidaysForDateRange(
  startDate: string,
  endDate: string,
  branchId?: string | null
): Promise<Holiday[]> {
  const startYear = parseInt(startDate.substring(0, 4), 10) || new Date().getFullYear();
  const endYear = parseInt(endDate.substring(0, 4), 10) || startYear;

  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
  }

  const allHolidaysPromises = years.map((y) => getHolidaysForYear(y, branchId));
  const results = await Promise.all(allHolidaysPromises);
  const combined = results.flat();

  // Deduplicate and filter strictly inside the date range
  const uniqueMap = new Map<string, Holiday>();
  combined.forEach((h) => {
    if (h.date >= startDate && h.date <= endDate) {
      uniqueMap.set(h.date, h);
    }
  });

  return Array.from(uniqueMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Check if a date string is a holiday
 */
export function findHolidayForDate(dateStr: string, holidays: Holiday[]): Holiday | undefined {
  return holidays.find((h) => h.date === dateStr);
}
