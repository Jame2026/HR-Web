import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";

/** Filters, sort and page live in the URL, so refresh, Back and shared links keep them. */
export function useReportParams() {
  const [params, setParams] = useSearchParams();
  function update(changes: Record<string, string>, replace = false) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      // Any change other than turning the page returns to page 1.
      if (!("page" in changes)) next.delete("page");
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace });
  }
  function clear() {
    setParams((previous) => new URLSearchParams({ module: previous.get("module") ?? "" }));
  }
  return { params, update, clear };
}

/** Loads report data; a failure stays a failure and is never shown as zeros. */
export function useReportData<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt} ${url}`;
  const [result, setResult] = useState<{ key: string; data?: T }>();

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const data = await api.get<T>(url);
        if (current) setResult({ key, data });
      } catch {
        if (current) setResult({ key });
      }
    }
    // Waiting a tick keeps fast typing from sending a request per letter.
    const timer = window.setTimeout(() => void load(), 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [url, key]);

  const fresh = result?.key === key ? result : undefined;
  return {
    data: fresh?.data,
    // Keeps the last answer so filter lists do not empty while the next one loads.
    previous: result?.data,
    loading: !fresh,
    error: !!fresh && !fresh.data,
    retry: () => setAttempt((value) => value + 1),
  };
}
