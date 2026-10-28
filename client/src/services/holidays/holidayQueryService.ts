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

function normalizeHolidaysForYear(holidays: Holiday[], year: number): Holiday[] {
  return holidays.map((holiday) => {
    if (holiday.date.startsWith(`${year}-`)) return holiday;
    // Older Cambodia Labor Law rows can have a wrong year prefix while retaining
    // the correct official month/day. Keep the selected policy year authoritative.
    return { ...holiday, date: `${year}-${holiday.date.slice(5)}` };
  });
}

function publishedCalendarForYear(year: number): Holiday[] | null {
  const published = CAMBODIA_HOLIDAYS_FALLBACK[year];
  return published ? published.map((holiday) => ({ ...holiday })) : null;
}

function mergePublishedAndCustomHolidays(published: Holiday[], stored: Holiday[]): Holiday[] {
  const publishedDates = new Set(published.map((holiday) => holiday.date));
  const customHolidays = stored.filter((holiday) =>
    !publishedDates.has(holiday.date) &&
    !/meak\s*bochea/i.test(holiday.name)
  );
  return [...published, ...customHolidays].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Load holidays for a specific year from Supabase, local cache, or Cambodia API
 */
export async function getHolidaysForYear(year: number, branchId?: string | null): Promise<Holiday[]> {
  const published = publishedCalendarForYear(year);

  const cachedYearEntry = yearHolidaysCache.get(year);
  if (cachedYearEntry && Date.now() - cachedYearEntry.timestamp < 120000) {
    if (published && (
      cachedYearEntry.data.length !== published.length ||
      cachedYearEntry.data.some((holiday, index) => holiday.date !== published[index]?.date)
    )) {
      const reconciled = mergePublishedAndCustomHolidays(published, cachedYearEntry.data);
      yearHolidaysCache.set(year, { data: reconciled, timestamp: Date.now() });
      saveCachedHolidays(year, reconciled);
      return filterHolidaysByBranch(reconciled, branchId);
    }
    return filterHolidaysByBranch(cachedYearEntry.data, branchId);
  }

  let yearPromise = inflightYearPromise.get(year);
  if (!yearPromise) {
    yearPromise = (async () => {
      // 1. If official published calendar exists, it takes precedence over stale cache or incomplete APIs
      if (published) {
        try {
          const { data, error } = await supabase
            .from("holidays")
            .select("*")
            .eq("year", year)
            .is("deleted_at", null)
            .order("date", { ascending: true });

          if (!error && data && data.length > 0) {
            const normalized = normalizeHolidaysForYear(data as Holiday[], year)
              .sort((a, b) => a.date.localeCompare(b.date));
            const differsFromPublished = (
              normalized.length !== published.length ||
              normalized.some((holiday, index) => holiday.date !== published[index]?.date)
            );
            if (!differsFromPublished) {
              yearHolidaysCache.set(year, { data: normalized, timestamp: Date.now() });
              saveCachedHolidays(year, normalized);
              return normalized;
            }
            const reconciled = mergePublishedAndCustomHolidays(published, normalized);
            yearHolidaysCache.set(year, { data: reconciled, timestamp: Date.now() });
            saveCachedHolidays(year, reconciled);
            return reconciled;
          }
        } catch (err) {
          console.warn(`[HolidaysService] Supabase read failed, checking fallback:`, err);
        }

        yearHolidaysCache.set(year, { data: published, timestamp: Date.now() });
        saveCachedHolidays(year, published);
        return published;
      }

      // 2. Try reading from Supabase for unlisted years
      try {
        const { data, error } = await supabase
          .from("holidays")
          .select("*")
          .eq("year", year)
          .is("deleted_at", null)
          .order("date", { ascending: true });

        if (!error && data && data.length > 0) {
          const normalized = normalizeHolidaysForYear(data as Holiday[], year)
            .sort((a, b) => a.date.localeCompare(b.date));
          yearHolidaysCache.set(year, { data: normalized, timestamp: Date.now() });
          saveCachedHolidays(year, normalized);
          return normalized;
        }
      } catch (err) {
        console.warn(`[HolidaysService] Supabase read failed, checking fallback:`, err);
      }

      const cached = getCachedHolidays(year);
      if (cached && cached.length > 0) {
        const normalized = normalizeHolidaysForYear(cached, year)
          .sort((a, b) => a.date.localeCompare(b.date));
        yearHolidaysCache.set(year, { data: normalized, timestamp: Date.now() });
        return normalized;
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
