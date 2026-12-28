import { useCallback, useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { todayYMD, DEFAULT_TIMEZONE } from "@/lib/date";
import { attendance, headcount, workforce, type HeadcountRow, type BranchData, type RecordRow } from "../metrics";

type Result<T> = { key: string; value?: T; failed?: boolean };
function useRead<R, T>(url: string, revision: number, map: (response: R) => T) {
  const key = revision + url;
  const [result, setResult] = useState<Result<T>>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    let current = true;
    async function load() {
      try {
        const response = await api.get<R>(url, { signal: controller.signal });
        if (current) setResult({ key, value: map(response) });
      } catch {
        if (current) setResult({ key, failed: true });
      } finally {
        window.clearTimeout(timer);
      }
    }
    queueMicrotask(() => { if (current) void load(); });
    return () => {
      current = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [url, key, map]);
  const fresh = result?.key === key ? result : undefined;
  return { ...fresh, loading: !!url && !fresh };
}

function preferences(rows: { key: string; value: string }[]) {
  const settings = Object.fromEntries(rows.map(row => [row.key, row.value]));
  const zone = settings.timezone || DEFAULT_TIMEZONE;
  todayYMD(zone);
  const currency = settings.default_currency?.toUpperCase();
  return { zone, currency: /^[A-Z]{3}$/.test(currency ?? "") ? currency : undefined };
}

export interface Scope {
  branch: string;
  analytics: boolean;
  reports: boolean;
  salary: boolean;
}

export function useAdminDashboard(scope: Scope) {
  const [revision, setRevision] = useState(0);
  const [chosenYear, chooseYear] = useState<number>();
  const settings = useRead(scope.branch ? "/settings/system?keys=timezone%2Cdefault_currency" : "", revision, preferences);
  const zone = settings.value?.zone ?? DEFAULT_TIMEZONE;
  const today = todayYMD(zone);
  const currentYear = Number(today?.slice(0, 4));
  const year = chosenYear ?? currentYear;
  const branch = encodeURIComponent(scope.branch);
  const canReport = !!branch && (scope.analytics || scope.reports);
  const full = scope.analytics && scope.salary;
  const summarize = useCallback((response: BranchData) => workforce(response, today, true), [today]);
  const staff = useRead(branch && full && !settings.loading ? "/analytics/branch?branchId=" + branch : "", revision, summarize);
  const counts = useRead<HeadcountRow[], Partial<ReturnType<typeof workforce>>>(canReport && !full ?
    "/analytics/report-headcount?recordStatus=active&branchId=" + branch : "", revision, headcount);
  const daily = useAttendance(canReport && !settings.loading, branch, today, currentYear, revision, true);
  const trend = useAttendance(canReport && !settings.loading, branch, today, year, revision, false);
  const loading = settings.loading || staff.loading || counts.loading || daily.loading || trend.loading;
  const failed = settings.failed || staff.failed || counts.failed || daily.failed || trend.failed;
  return {
    summary: staff.value ?? counts.value, present: daily.value?.present, series: trend.value, zone, today, year, currentYear,
    currency: settings.value?.currency, loading, failed, chooseYear,
    refresh: () => { if (!loading) setRevision(value => value + 1); },
  };
}

function useAttendance(enabled: boolean, branch: string, today: string, year: number, revision: number, daily: boolean) {
  const from = daily ? today : year + "-01-01";
  const to = daily || today?.startsWith(year + "-") ? today : year + "-12-31";
  const map = useCallback((rows: RecordRow[]) => attendance(rows, year, today), [year, today]);
  const url = "/analytics/attendance-records?branchId=" + branch + "&recordStatus=active&dateFrom=" + from + "&dateTo=" + to;
  return useRead(enabled ? url : "", revision, map);
}
