import { useEffect, useMemo, useState } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { attendanceCache } from "../../services/attendanceCacheService";
import type { WorkLocation } from "../../types";
import type { FilterOptionItem } from "./AttendanceFilterFlyoutPanel";
import type { ActiveCategory } from "./filterFlyoutTypes";

interface FilterOptions {
  branches: { id: string; name: string }[];
  workLocations: WorkLocation[];
  divisions: string[];
  depts: string[];
  positions: string[];
  employeeTypes: string[];
  employeeLevels: string[];
}

function sortedOptions(values: string[]): FilterOptionItem[] {
  const unique = Array.from(new Set(values.filter(Boolean).map((value) => String(value).trim()))).filter(Boolean);
  unique.sort((a, b) => {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  });
  return unique.map((value) => ({ id: value, label: value }));
}

export function useFilterFlyoutOptions({ branches, workLocations, divisions, depts, positions, employeeTypes, employeeLevels }: FilterOptions, activeCategory: ActiveCategory): FilterOptionItem[] {
  const { visibleBranches, branches: scopeBranches } = useBranchScope();
  const [fetchedBranches, setFetchedBranches] = useState<{ id: string; name: string }[]>(() => attendanceCache.getCachedBranches() || []);
  const [fetchedWorkLocations, setFetchedWorkLocations] = useState<WorkLocation[]>(() => attendanceCache.getCachedWorkLocations() || []);
  const [fetchedDivisions, setFetchedDivisions] = useState<string[]>(() => attendanceCache.getCachedTableValues("divisions") || []);
  const [fetchedDepts, setFetchedDepts] = useState<string[]>(() => attendanceCache.getCachedTableValues("departments") || []);
  const [fetchedPositions, setFetchedPositions] = useState<string[]>(() => attendanceCache.getCachedTableValues("positions") || []);

  useEffect(() => {
    attendanceCache.getBranches().then((data) => {
      if (data && data.length > 0) setFetchedBranches(data);
    }).catch(() => setFetchedBranches([]));
    attendanceCache.getWorkLocations().then((data) => {
      if (data && data.length > 0) setFetchedWorkLocations(data);
    }).catch(() => setFetchedWorkLocations([]));
    attendanceCache.getTableValues("divisions", []).then((data) => {
      if (data && data.length > 0) setFetchedDivisions(data);
    }).catch(() => setFetchedDivisions([]));
    attendanceCache.getTableValues("departments", []).then((data) => {
      if (data && data.length > 0) setFetchedDepts(data);
    }).catch(() => setFetchedDepts([]));
    attendanceCache.getTableValues("positions", []).then((data) => {
      if (data && data.length > 0) setFetchedPositions(data);
    }).catch(() => setFetchedPositions([]));
  }, []);

  const effectiveBranches = useMemo(() => {
    if (branches && branches.length > 0) return branches.filter((b: any) => !b.is_site);
    if (visibleBranches && visibleBranches.length > 0) return visibleBranches.map((b) => ({ id: b.id, name: b.name }));
    if (scopeBranches && scopeBranches.length > 0) return scopeBranches.filter((b) => !b.is_site).map((b) => ({ id: b.id, name: b.name }));
    if (fetchedBranches && fetchedBranches.length > 0) return fetchedBranches.filter((b: any) => !b.is_site);
    const cached = attendanceCache.getCachedBranches();
    if (cached && cached.length > 0) return cached;
    return [];
  }, [branches, visibleBranches, scopeBranches, fetchedBranches]);

  const effectiveWorkLocations = useMemo(() => {
    if (workLocations && workLocations.length > 0) return workLocations;
    if (fetchedWorkLocations && fetchedWorkLocations.length > 0) return fetchedWorkLocations;
    const cached = attendanceCache.getCachedWorkLocations();
    if (cached && cached.length > 0) return cached;
    if (scopeBranches && scopeBranches.length > 0) {
      return scopeBranches
        .filter((b) => b.is_site)
        .map((s) => ({
          id: s.id.replace(/^site:/, ""),
          name: s.name,
          branch_id: s.branch_id || "",
        } as WorkLocation));
    }
    return [];
  }, [workLocations, fetchedWorkLocations, scopeBranches]);

  const effectiveDivisions = useMemo(() => {
    if (divisions && divisions.length > 0) return divisions;
    return fetchedDivisions;
  }, [divisions, fetchedDivisions]);

  const effectiveDepts = useMemo(() => {
    if (depts && depts.length > 0) return depts;
    return fetchedDepts;
  }, [depts, fetchedDepts]);

  const effectivePositions = useMemo(() => {
    if (positions && positions.length > 0) return positions;
    return fetchedPositions;
  }, [positions, fetchedPositions]);

  const buOptions = useMemo<FilterOptionItem[]>(() => {
    return effectiveBranches.map((b) => ({ id: b.id, label: b.name }));
  }, [effectiveBranches]);

  const siteOptions = useMemo<FilterOptionItem[]>(() => {
    if (!effectiveWorkLocations || effectiveWorkLocations.length === 0) return [];
    return effectiveWorkLocations.map((s) => {
      const bName = effectiveBranches.find((b) => b.id === s.branch_id)?.name;
      return {
        id: s.id,
        label: s.name,
        fullLabel: bName ? `${bName} — ${s.name}` : s.name,
      };
    });
  }, [effectiveWorkLocations, effectiveBranches]);

  const divisionOptions = useMemo(() => sortedOptions(effectiveDivisions), [effectiveDivisions]);

  const deptOptions = useMemo(() => sortedOptions(effectiveDepts), [effectiveDepts]);

  const positionOptions = useMemo<FilterOptionItem[]>(
    () => effectivePositions.filter(Boolean).map((p) => ({ id: p, label: p })),
    [effectivePositions]
  );

  const defaultTypes = useMemo(() => ["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"], []);
  const effectiveTypes = useMemo(() => {
    if (employeeTypes && employeeTypes.length > 0) return employeeTypes;
    return defaultTypes;
  }, [employeeTypes, defaultTypes]);

  const typeOptions = useMemo<FilterOptionItem[]>(
    () => effectiveTypes.filter(Boolean).map((t) => ({ id: t, label: t.replaceAll("_", " ") })),
    [effectiveTypes]
  );

  const defaultLevels = useMemo(() => ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"], []);
  const effectiveLevels = useMemo(() => {
    if (employeeLevels && employeeLevels.length > 0) return employeeLevels;
    const cached = attendanceCache.getCachedTableValues("employee_levels");
    if (cached && cached.length > 0) return cached;
    return defaultLevels;
  }, [employeeLevels, defaultLevels]);

  const levelOptions = useMemo<FilterOptionItem[]>(
    () => effectiveLevels.filter(Boolean).map((l) => ({ id: l, label: l })),
    [effectiveLevels]
  );

  const currentCategoryItems = useMemo<FilterOptionItem[]>(() => {
    switch (activeCategory) {
      case "bu":
        return buOptions;
      case "site":
        return siteOptions;
      case "division":
        return divisionOptions;
      case "department":
        return deptOptions;
      case "position":
        return positionOptions;
      case "employee_type":
        return typeOptions;
      case "employee_level":
        return levelOptions;
      default:
        return [];
    }
  }, [activeCategory, buOptions, siteOptions, divisionOptions, deptOptions, positionOptions, typeOptions, levelOptions]);

  return currentCategoryItems;
}
