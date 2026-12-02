import { useState, useCallback } from "react";
import type { ExitEmployee } from "../types";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";
import { compareExitEmployees, matchExitEmployee } from "./exitEmployeeMatch";

export function useExitEmployeeSearch() {
  const [results, setResults] = useState<ExitEmployee[]>([]);
  const [searching, setSearching] = useState(false);

  const search = useCallback(
    async (q: string = "") => {
      setSearching(true);

      const { data, error } = await asResult(api.get<any[]>("/employees/directory"));

      if (!error && data) {
        let emps = (data as any[]).map((x) => ({
          ...x,
          branches: Array.isArray(x.branches) ? x.branches[0] : x.branches || null,
        })) as ExitEmployee[];

        // Same matching rules as the Leave request form: PIN/numeric search, then name, BU,
        // role and department.
        emps = emps.filter((emp) => matchExitEmployee(emp, q));
        emps.sort(compareExitEmployees);

        setResults(emps);
      } else {
        setResults([]);
      }
      setSearching(false);
    },
    []
  );

  const clear = useCallback(() => setResults([]), []);

  return {
    results,
    searching,
    search,
    clear,
  };
}
