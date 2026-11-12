import { api } from "@/shared/lib/apiClient";
import type { Holiday } from "./holidayTypes";
import { fetchCambodiaHolidaysFromApi } from "./holidayApi";
import { getCachedHolidays, saveCachedHolidays } from "./holidayCache";
import { invalidateHolidaysCache } from "./holidayQueryService";

type HolidayInput = Omit<Holiday, "id" | "created_at">;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Holiday request failed";
}

export async function syncCambodiaHolidays(
  year: number,
  branchId?: string | null
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const holidays = await fetchCambodiaHolidaysFromApi(year);
    if (holidays.length === 0) return { success: false, count: 0, error: `No holidays returned for year ${year}` };

    const rows = holidays.map((holiday) => ({
      date: holiday.date,
      name: holiday.name,
      local_name: holiday.local_name ?? null,
      year,
      is_paid: holiday.is_paid,
      branch_id: branchId ?? null,
    }));
    await api.put<{ count: number }>("/holidays/sync", {
      year, branch_id: branchId ?? null, holidays: rows,
    });
    invalidateHolidaysCache();
    saveCachedHolidays(year, rows);
    return { success: true, count: rows.length };
  } catch (error) {
    return { success: false, count: 0, error: errorMessage(error) };
  }
}

export async function createCustomHoliday(
  holiday: HolidayInput
): Promise<{ success: boolean; holiday?: Holiday; error?: string }> {
  try {
    const row = await api.post<Holiday>("/holidays", {
      date: holiday.date,
      name: holiday.name,
      local_name: holiday.local_name ?? null,
      year: holiday.year,
      is_paid: holiday.is_paid ?? true,
      branch_id: holiday.branch_id ?? null,
    });
    invalidateHolidaysCache();
    return { success: true, holiday: row };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function updateHoliday(
  id: string,
  holiday: HolidayInput
): Promise<{ success: boolean; error?: string }> {
  try {
    await api.put<Holiday>(`/holidays/${encodeURIComponent(id)}`, {
      date: holiday.date,
      name: holiday.name,
      local_name: holiday.local_name ?? null,
      year: holiday.year,
      is_paid: holiday.is_paid,
      branch_id: holiday.branch_id ?? null,
    });
    invalidateHolidaysCache();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function deleteHoliday(
  idOrDate: string,
  year?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const isDate = /^\d{4}-\d{2}-\d{2}$/.test(idOrDate);
    if (isDate) {
      const targetYear = year || Number(idOrDate.slice(0, 4));
      const stored = await api.get<Holiday[]>(`/holidays?year=${targetYear}`);
      const matches = stored.filter((holiday) => holiday.date === idOrDate);
      if (matches.length > 1) throw new Error("Select a specific branch holiday to remove");
      if (matches[0]?.id) await api.delete(`/holidays/${encodeURIComponent(matches[0].id)}`);
      const cached = getCachedHolidays(targetYear) || [];
      saveCachedHolidays(targetYear, cached.filter((holiday) => holiday.date !== idOrDate));
    } else {
      await api.delete(`/holidays/${encodeURIComponent(idOrDate)}`);
      if (year) {
        const cached = getCachedHolidays(year) || [];
        saveCachedHolidays(year, cached.filter((holiday) => holiday.id !== idOrDate));
      }
    }
    invalidateHolidaysCache();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}
