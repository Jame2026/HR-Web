import { useCallback, useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";

export interface CarryForwardEntry {
  employeeId: string;
  carriedForward: number;
}

interface CarryForwardResponse {
  year: number;
  entries: CarryForwardEntry[];
  rolledOver: boolean;
}

type CarriedByEmployee = Map<string, number>;

const EMPTY: CarriedByEmployee = new Map();

export function usePersistedCarryForward(year: number, employeeIds: string[]) {
  const [carried, setCarried] = useState<CarriedByEmployee>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  const key = employeeIds
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
    .join(",");

  useEffect(() => {
    if (!key) {
      setCarried(EMPTY);
      setLoaded(true);
      return;
    }

    let active = true;
    const params = new URLSearchParams({ year: String(year) });
    api
      .get<CarryForwardResponse>(`/leave-rollover/carry-forward?${params}`)
      .then((response) => {
        if (!active) return;
        const wanted = new Set(key.split(","));
        setCarried(new Map(
          response.entries
            .filter((entry) => wanted.has(entry.employeeId))
            .map((entry) => [entry.employeeId, entry.carriedForward]),
        ));
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setCarried(EMPTY);
        setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [key, year]);

  const getCarried = useCallback(
    (employeeId: string): number => carried.get(employeeId) ?? 0,
    [carried],
  );

  return { getCarried, loaded, hasRollover: carried.size > 0 };
}
