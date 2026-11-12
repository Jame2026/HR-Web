import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  type Holiday,
  getHolidaysForYear,
  getHolidaysForDateRange,
  syncCambodiaHolidays,
  createCustomHoliday,
  updateHoliday as updateHolidayRecord,
  deleteHoliday,
  findHolidayForDate,
} from "@/features/leave-holidays/holidays/services/holidaysService";
import { todayYMD } from "@/lib/date";

export function useHolidays(branchId?: string | null, initialYear?: number) {
  const currentYear = initialYear || new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const latestLoadId = useRef(0);

  // Consumers can change the selected year after this hook has mounted.
  // Keep the internal fetch year in sync so each year loads its own calendar data.
  useEffect(() => {
    if (initialYear && initialYear !== year) {
      setHolidays([]);
      setLoading(true);
      setYear(initialYear);
    }
  }, [initialYear, year]);

  const loadHolidays = useCallback(async (targetYear: number) => {
    const loadId = ++latestLoadId.current;
    setLoading(true);
    try {
      const data = await getHolidaysForYear(targetYear, branchId);
      if (loadId === latestLoadId.current) {
        setHolidays(data);
      }
    } catch (err) {
      console.error("[useHolidays] Failed to load holidays:", err);
    } finally {
      if (loadId === latestLoadId.current) {
        setLoading(false);
      }
    }
  }, [branchId]);

  useEffect(() => {
    loadHolidays(year);
  }, [year, loadHolidays]);

  const syncYear = useCallback(
    async (targetYear: number) => {
      setSyncing(true);
      try {
        const res = await syncCambodiaHolidays(targetYear, branchId);
        await loadHolidays(targetYear);
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [branchId, loadHolidays]
  );

  const todayStr = useMemo(() => todayYMD(), []);
  const todayHoliday = useMemo(
    () => findHolidayForDate(todayStr, holidays),
    [todayStr, holidays]
  );

  const isHolidayDate = useCallback(
    (dateStr: string) => findHolidayForDate(dateStr, holidays),
    [holidays]
  );

  const addHoliday = useCallback(
    async (holiday: Omit<Holiday, "id" | "created_at">) => {
      const res = await createCustomHoliday(holiday);
      if (res.success) {
        await loadHolidays(holiday.year);
      }
      return res;
    },
    [loadHolidays]
  );

  const removeHoliday = useCallback(
    async (idOrDate: string, targetYear?: number) => {
      const res = await deleteHoliday(idOrDate, targetYear || year);
      if (res.success) {
        await loadHolidays(targetYear || year);
      }
      return res;
    },
    [year, loadHolidays]
  );

  const updateHoliday = useCallback(
    async (id: string, holiday: Omit<Holiday, "id" | "created_at">) => {
      const res = await updateHolidayRecord(id, holiday);
      if (res.success) await loadHolidays(holiday.year);
      return res;
    },
    [loadHolidays]
  );

  return {
    year,
    setYear,
    holidays,
    loading,
    syncing,
    todayHoliday,
    isHolidayDate,
    loadHolidays,
    syncYear,
    addHoliday,
    updateHoliday,
    removeHoliday,
    getHolidaysForDateRange,
  };
}
