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

/**
 * The persisted `carried_in` for the current leave year, written by the year-end rollover.
 * The client adds it to entitlement instead of recomputing last year's balance, so both the
 * Leave module and Self Service read the same numbers.
 */
export function usePersistedCarryForward(year: number, employeeIds: string[]) {
  const [carried, setCarried] = useState<CarriedByEmployee>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  const key = employeeIds.filter(Boolean).sort().join(",");

  useEffect(() => {
    if (!key) {
      setCarried(EMPTY);
      setLoaded(true);
      return;
    }

    let active = true;
    const params = new URLSearchParams({ year: String(year), employeeIds: key });
    api
      .get<CarryForwardResponse>(`/leave-rollover/carry-forward?${params}`)
      .then((response) => {
        if (!active) return;
        setCarried(new Map(response.entries.map((entry) => [entry.employeeId, entry.carriedForward])));
        setLoaded(true);
      })
      .catch(() => {
        // A missing rollover must not block leave balances; treat carried days as zero.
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
