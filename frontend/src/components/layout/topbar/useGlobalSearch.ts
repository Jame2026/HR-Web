import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { matchEmployeeSearch } from "@/features/employees-hr/employees/searchUtils";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";
import type { SearchResult } from "./types";
import { MODULE_SEARCH_RESULTS, pathToModule } from "./constants";

interface EmployeeSearchRow {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  kh_name?: string | null;
  role?: string | null;
  position?: string | null;
  employee_level?: string | null;
  department?: string | null;
  biometric_user_id?: string | null;
  employee_code?: string | null;
  branches?: { name?: string | null } | null;
}

interface CandidateSearchRow {
  id: string;
  full_name: string;
  stage: string;
  job_postings?: { title?: string | null } | null;
}

export function useGlobalSearch(can: (module: string) => boolean) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const runSearch = useCallback(
    async (q: string) => {
      const query = q.trim().toLowerCase();
      if (!query) {
        setSearchResults([]);
        setSearchOpen(false);
        return;
      }
      setSearchLoading(true);

      const results: SearchResult[] = [];
      try {
        const cleanQuery = query.replace(/^(id\s*[:#-]?|#)/i, "").trim();
        const employeeParams = new URLSearchParams({ search: cleanQuery });
        const candidateParams = new URLSearchParams({ q: query });
        const [employeeResponse, candidateResponse] = await Promise.allSettled([
          api.get<EmployeeSearchRow[]>(`/employees/directory?${employeeParams.toString()}`),
          api.get<CandidateSearchRow[]>(`/recruitment/candidates/search?${candidateParams.toString()}`),
        ]);
        const employees = employeeResponse.status === "fulfilled" ? employeeResponse.value : [];
        const candidates = candidateResponse.status === "fulfilled" ? candidateResponse.value : [];

        employees.filter((employee) => matchEmployeeSearch(employee, q)).slice(0, 6).forEach((employee) => {
          const branchName = employee.branches?.name || "";
          const staffId = employee.biometric_user_id || employee.employee_code || "";
          const idPart = staffId ? `ID: ${staffId}` : "";
          const designation = formatEmployeeDesignation(employee, "Staff");
          const sublabel = [idPart, branchName, designation].filter(Boolean).join(" · ");
          const khmerName = employee.kh_name ? ` (${employee.kh_name})` : "";
          const label = `${formatKhmerFullName(employee)}${khmerName}`.trim();
          results.push({
            id: `emp-${employee.id}`,
            label,
            sublabel,
            icon: "ri-user-line",
            path: `/employees/${employee.id}`,
            category: "Employee",
          });
        });

        candidates.forEach((candidate) => {
          results.push({
            id: `cand-${candidate.id}`,
            label: candidate.full_name,
            sublabel: `${candidate.job_postings?.title ?? "Candidate"} · ${candidate.stage}`,
            icon: "ri-briefcase-line",
            path: `/hire/candidate/${candidate.id}`,
            category: "Candidate",
          });
        });
      } finally {
        const matchedModules = MODULE_SEARCH_RESULTS
          .filter(
            (module) =>
              can(module.module || pathToModule(module.path)) &&
              ((module.label.toLowerCase().includes(query) || appUiText(module.label).toLowerCase().includes(query)) || (module.sublabel.toLowerCase().includes(query) || appUiText(module.sublabel).toLowerCase().includes(query)))
          )
          .slice(0, 4);
        results.push(...matchedModules);
        setSearchResults(results);
        setSearchOpen(results.length > 0 || query.length >= 1);
        setSearchLoading(false);
      }
    },
    [can]
  );

  useEffect(() => {
    const timer = setTimeout(() => runSearch(searchQuery), 250);
    return () => clearTimeout(timer);
  }, [searchQuery, runSearch]);

  const handleSelectResult = useCallback(
    (result: SearchResult) => {
      navigate(result.path);
      setSearchQuery("");
      setSearchOpen(false);
    },
    [navigate]
  );

  const clearSearch = useCallback(() => {
    setSearchQuery("");
    setSearchOpen(false);
  }, []);

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    searchOpen,
    setSearchOpen,
    searchLoading,
    handleSelectResult,
    clearSearch,
  };
}
