import { useEffect, useState } from "react";
import { trainingApi } from "../api/trainingApi";
import type { CatalogResponse, CourseCategory } from "../api/types";
import { toCategory } from "../components/catalog/categories";

interface Result {
  branchId: string | null;
  data: CatalogResponse | null;
  error: boolean;
}

interface UseCatalogOptions {
  branchId: string | null;
  enabled: boolean;
  /** Refetches quietly whenever one of these changes (data written by the legacy modals and views). */
  revision: [unknown, unknown];
}

export function useCatalog({ branchId, enabled, revision: [first, second] }: UseCatalogOptions) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CourseCategory | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    trainingApi.catalog(branchId).then(
      (data) => { if (active) setResult({ branchId, data, error: false }); },
      () => {
        // Keep showing this branch's data if only a refresh failed.
        if (active) setResult((previous) => ({ branchId, data: previous?.branchId === branchId ? previous.data : null, error: true }));
      },
    );
    return () => { active = false; };
  }, [branchId, enabled, attempt, first, second]);

  // A result of another branch is never shown.
  const current = result?.branchId === branchId ? result : undefined;
  const data = current?.data ?? null;
  const query = search.trim().toLowerCase();
  const visible = (data?.courses ?? []).filter((course) =>
    (!category || toCategory(course.category) === category) && course.title.toLowerCase().includes(query));

  return {
    data,
    error: current?.error ?? false,
    visible,
    search,
    setSearch,
    category,
    setCategory,
    clearFilters: () => { setSearch(""); setCategory(null); },
    retry: () => { setResult(undefined); setAttempt((value) => value + 1); },
  };
}

export type Catalog = ReturnType<typeof useCatalog>;
