import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/shared/lib/apiClient";

const REFRESH_MS = 5000;

export interface MigrationRun {
  id: string;
  status: string;
  created_at: string;
  source_device: { device_name: string };
  target_device: { device_name: string };
  items: Array<{
    id: string;
    pin: string;
    status: string;
    error: string | null;
    employee: { first_name: string; last_name: string };
  }>;
}

export const isRunActive = (run: MigrationRun) => run.status === "collecting" || run.status === "sending";

/** The server's migration runs, refreshed while one is still working. */
export function useMigrationRuns() {
  const [runs, setRuns] = useState<MigrationRun[]>([]);
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);

  const reload = useCallback(() => api.get<MigrationRun[]>("/attendance/terminal/migrations").then(
    (rows) => { setRuns(rows); setFailed(false); },
    () => setFailed(true),
  ), []);

  useEffect(() => { void reload(); }, [reload]);

  const active = runs.some(isRunActive);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      if (loading.current) return;
      loading.current = true;
      void reload().finally(() => { loading.current = false; });
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [active, reload]);

  return { runs, failed, reload };
}
