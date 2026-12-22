import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { getUiLocale } from "@/i18n/locale";
import { todayYMD } from "@/lib/date";
import {
  buildAnalytics,
  emptyAnalytics,
  monthBounds,
  toRecords,
  type AnalyticsFilters,
  type AnalyticsPayload,
  type RawAttendanceRow,
} from "./deriveAnalytics";

interface UseAttendanceAnalyticsOptions {
  /** Branch the caller may see; null means every branch (global admins). */
  branchId: string | null;
  /** Departments offered by the filter, scoped to the same branch. */
  departmentFilter?: string;
}

const initialRange = () => {
  const bounds = monthBounds(new Date());
  return { from: bounds.from, to: todayYMD() > bounds.to ? bounds.to : todayYMD() };
};

export function useAttendanceAnalytics({ branchId, departmentFilter = "" }: UseAttendanceAnalyticsOptions) {
  const range = useMemo(initialRange, []);
  const [filters, setFilters] = useState<AnalyticsFilters>({
    dateFrom: range.from,
    dateTo: range.to,
    branchId: branchId || "",
    division: "",
    department: departmentFilter,
    device: "",
    search: "",
  });
  const [rows, setRows] = useState<RawAttendanceRow[] | null>(null);
  const [knownDevices, setKnownDevices] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const locale = getUiLocale("en-US");

  // A global admin may switch branches; a scoped admin is pinned by the server.
  useEffect(() => {
    setFilters((prev) => (prev.branchId === (branchId || "") ? prev : { ...prev, branchId: branchId || "" }));
  }, [branchId]);

  useEffect(() => {
    setFilters((prev) => (prev.department === departmentFilter ? prev : { ...prev, department: departmentFilter }));
  }, [departmentFilter]);

  useEffect(() => {
    let active = true;
    api
      .get<{ devices?: Array<{ device_name?: string | null; device_serial?: string | null }> }>("/attendance/terminal/dashboard")
      .then((res) => {
        if (!active) return;
        const names = (res?.devices || [])
          .map((d) => d.device_name || d.device_serial || "")
          .filter(Boolean);
        setKnownDevices(Array.from(new Set(names)).sort());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Only the server-side filters refetch; search, division, department, and device narrow loaded rows.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const params = new URLSearchParams();
      if (filters.branchId) params.set("branchId", filters.branchId);
      if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
      if (filters.dateTo) params.set("dateTo", filters.dateTo);
      params.set("recordStatus", "active");

      setLoading(true);
      try {
        const loaded = await api.get<RawAttendanceRow[]>(`/analytics/attendance-records?${params.toString()}`);
        if (cancelled) return;
        setRows(Array.isArray(loaded) ? loaded : []);
        setFailed(false);
      } catch {
        if (cancelled) return;
        setRows(null);
        setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [filters.branchId, filters.dateFrom, filters.dateTo, reloadToken]);

  const payload: AnalyticsPayload = useMemo(
    () => (rows ? buildAnalytics(rows, filters, locale) : { ...emptyAnalytics(), failed }),
    [rows, filters, locale, failed],
  );

  const normalizedRows = useMemo(() => (rows ? toRecords(rows) : []), [rows]);

  // Choices come from every loaded row so picking one does not hide the others.
  const divisionOptions = useMemo(
    () =>
      Array.from(new Set(normalizedRows.map((record) => record.division)))
        .filter((division) => division && division !== "—")
        .sort(),
    [normalizedRows],
  );

  const departmentOptions = useMemo(
    () =>
      Array.from(new Set(normalizedRows.map((record) => record.department)))
        .filter((department) => department && department !== "—")
        .sort(),
    [normalizedRows],
  );

  const deviceOptions = useMemo(
    () =>
      Array.from(new Set([...knownDevices, ...normalizedRows.flatMap((record) => record.devices)]))
        .filter(Boolean)
        .sort(),
    [knownDevices, normalizedRows],
  );

  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);
  const setRange = useCallback((dateFrom: string, dateTo: string) => {
    setFilters((prev) => ({ ...prev, dateFrom, dateTo }));
  }, []);
  const setBranch = useCallback((id: string) => {
    setFilters((prev) => ({ ...prev, branchId: id }));
  }, []);
  const setDivision = useCallback((division: string) => {
    setFilters((prev) => ({ ...prev, division }));
  }, []);
  const setDepartment = useCallback((department: string) => {
    setFilters((prev) => ({ ...prev, department }));
  }, []);
  const setDevice = useCallback((device: string) => {
    setFilters((prev) => ({ ...prev, device }));
  }, []);
  const setSearch = useCallback((search: string) => {
    setFilters((prev) => ({ ...prev, search }));
  }, []);

  return {
    filters,
    payload,
    loading,
    divisionOptions,
    departmentOptions,
    deviceOptions,
    refresh,
    setRange,
    setBranch,
    setDivision,
    setDepartment,
    setDevice,
    setSearch,
  };
}
