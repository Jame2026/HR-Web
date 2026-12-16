import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";

interface ContractTypeRow {
  name?: string | null;
  status?: string | null;
}

let cachedOptions: string[] | null = null;
let pending: Promise<string[]> | null = null;

function loadContractTypeOptions(): Promise<string[]> {
  if (cachedOptions) return Promise.resolve(cachedOptions);
  pending ??= api
    .get<ContractTypeRow[]>("/reference/contract-types")
    .then((rows) => {
      const names = (Array.isArray(rows) ? rows : [])
        .filter((row) => (row.status ?? "active").toLowerCase() === "active")
        .map((row) => row.name?.trim() ?? "")
        .filter(Boolean);
      cachedOptions = [...new Set(names)];
      return cachedOptions;
    })
    .catch(() => [])
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function useContractTypeOptions(): { options: string[]; loading: boolean } {
  const [options, setOptions] = useState<string[]>(cachedOptions ?? []);
  const [loading, setLoading] = useState(cachedOptions === null);

  useEffect(() => {
    let active = true;
    loadContractTypeOptions().then((names) => {
      if (!active) return;
      setOptions(names);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { options, loading };
}
