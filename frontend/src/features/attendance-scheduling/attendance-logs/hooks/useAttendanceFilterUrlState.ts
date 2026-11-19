import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { AttendanceTabKey } from "../types";

export function useAttendanceFilterUrlState() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSubTab = searchParams.get("subTab") as AttendanceTabKey | null;
  const [activeTab, setActiveTabState] = useState<AttendanceTabKey>(
    urlSubTab === "records" || urlSubTab === "live" || urlSubTab === "matrix" || urlSubTab === "summary"
      ? urlSubTab
      : "records"
  );

  const setActiveTab = useCallback(
    (tab: AttendanceTabKey) => {
      setActiveTabState(tab);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (tab === "records") {
          next.delete("subTab");
        } else {
          next.set("subTab", tab);
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const [page, setPageState] = useState<number>(!isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1);
  const setPage = useCallback(
    (newPageOrFn: number | ((prev: number) => number)) => {
      setPageState((prev) => {
        const resolved = typeof newPageOrFn === "function" ? newPageOrFn(prev) : newPageOrFn;
        return Math.max(1, resolved);
      });
    },
    []
  );

  useEffect(() => {
    setSearchParams(
      (sp) => {
        const currentParam = sp.get("page");
        const targetParam = page > 1 ? String(page) : null;
        if (currentParam === targetParam || (!currentParam && !targetParam)) {
          return sp;
        }
        const next = new URLSearchParams(sp);
        if (targetParam) {
          next.set("page", targetParam);
        } else {
          next.delete("page");
        }
        return next;
      },
      { replace: true }
    );
  }, [page, setSearchParams]);

  return { activeTab, setActiveTab, page, setPage };
}
