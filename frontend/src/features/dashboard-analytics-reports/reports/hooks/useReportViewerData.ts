import { useState, useEffect, useCallback } from "react";
import type { ReportConfig, ReportRow } from "../types";
import {
  REPORT_FETCHERS,
} from "../fetchers";
export function useReportViewerData(config: ReportConfig, onDataReady: (rows: ReportRow[], cols: string[]) => void) {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<Record<string, string | number>>({});

  const fetchModule = useCallback(async () => {
    const fetchFn = REPORT_FETCHERS[config.module];
    if (!fetchFn) return;
    const result = await fetchFn(config);
    setRows(result.rows);
    setColumns(result.columns);
    setSummary(result.summary);
    onDataReady(result.rows, result.columns);
  }, [config, onDataReady]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const run = async () => {
      const fetchFn = REPORT_FETCHERS[config.module];
      if (!fetchFn) return;
      const result = await fetchFn(config);
      if (cancelled) return;
      setRows(result.rows);
      setColumns(result.columns);
      setSummary(result.summary);
      onDataReady(result.rows, result.columns);
      setLoading(false);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [config, onDataReady]);

  // Refresh through the report APIs instead of subscribing to Supabase Realtime.
  useEffect(() => {
    const timer = window.setInterval(() => void fetchModule(), 30_000);
    return () => window.clearInterval(timer);
  }, [config.module, fetchModule]);

  return { rows, columns, loading, summary, reload: fetchModule };
}
