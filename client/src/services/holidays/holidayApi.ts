import { getKhmerHolidays } from "khmer-chhankitek-calendar";
import type { Holiday } from "./holidayTypes";
import { CAMBODIA_HOLIDAYS_FALLBACK } from "./holidayFallbacks";

/**
 * Fetch and calculate Cambodia public holidays.
 * 1. Published Cambodia Prakas calendars take precedence for verified years.
 * 2. Authentic Khmer Lunisolar engine calculates accurate dates (including Visak Bochea,
 *    Water Festival, Pchum Ben) while excluding non-official religious days (Meak Bochea).
 * 3. Nager.Date serves as an external network fallback.
 */
export async function fetchCambodiaHolidaysFromApi(year: number): Promise<Holiday[]> {
  const publishedCalendar = CAMBODIA_HOLIDAYS_FALLBACK[year];
  if (publishedCalendar) {
    return publishedCalendar.map((holiday) => ({ ...holiday }));
  }

  try {
    // 1. Calculate through authentic Khmer lunisolar calendar engine
    const khmerHols = getKhmerHolidays(year);
    if (Array.isArray(khmerHols) && khmerHols.length > 0) {
      // Exclude Meak Bochea (removed from official paid public holidays list under Sub-Decree No. 112)
      const filtered = khmerHols.filter((h) => {
        if (h.type === "religious" && (h.nameEn?.toLowerCase().includes("meak") || h.nameKm?.includes("មាឃ"))) {
          return false;
        }
        return true;
      });

      // Deduplicate by date, prioritizing 'public' type and complete English names
      const dateMap = new Map<string, Holiday>();
      for (const item of filtered) {
        const existing = dateMap.get(item.date);
        const newHol: Holiday = {
          date: item.date,
          name: item.nameEn,
          local_name: item.nameKm,
          year: year,
          is_paid: true,
          branch_id: null,
        };

        if (!existing) {
          dateMap.set(item.date, newHol);
        } else if (item.type === "public" && item.nameEn.length > existing.name.length) {
          dateMap.set(item.date, newHol);
        }
      }

      const list = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      if (list.length > 0) {
        return list;
      }
    }
  } catch (err) {
    console.warn(`[HolidaysService] Khmer calendar calculation error:`, err);
  }

  // 2. Network fallback to Nager.Date
  try {
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/KH`);
    if (response.ok) {
      const data: unknown = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        return data
          .filter((item): item is { date: string; name: string; localName?: string | null } =>
            Boolean(item && typeof item === "object" &&
              typeof (item as { date?: unknown }).date === "string" &&
              typeof (item as { name?: unknown }).name === "string")
          )
          .map((item) => ({
            date: item.date,
            name: item.name,
            local_name: item.localName || null,
            year,
            is_paid: true,
            branch_id: null,
          }))
          .sort((a, b) => a.date.localeCompare(b.date));
      }
    }
  } catch {
    // Continue with static fallback
  }

  // 3. Fallback to static Prakas data
  return (CAMBODIA_HOLIDAYS_FALLBACK[year] || []).map((h) => ({ ...h }));
}
