import { memo, useState, useEffect, useMemo, useCallback } from "react";
import type { Branch } from "../types";
import {
  EmployeesFilterFlyoutPanel,
  type FilterOptionItem,
} from "./filter/EmployeesFilterFlyoutPanel";
import {
  HierarchicalFilterDropdown,
  type FilterCategoryItem,
} from "@/shared/components/ui/hierarchical-filter-dropdown";

interface EmployeesFilterDropdownProps {
  filterBranch: string;
  setFilterBranch: (branch: string) => void;
  filterWorkLocation?: string;
  setFilterWorkLocation?: (loc: string) => void;
  filterDivision?: string;
  setFilterDivision?: (division: string) => void;
  filterDept: string;
  setFilterDept: (dept: string) => void;
  filterRole: string;
  setFilterRole: (role: string) => void;
  filterEmployeeType: string;
  setFilterEmployeeType: (type: string) => void;
  filterEmployeeLevel: string;
  setFilterEmployeeLevel: (level: string) => void;
  branches: Branch[];
  workSites?: { id: string; name: string; branch_id: string }[];
  divisions?: (string | null | undefined)[];
  depts: (string | null | undefined)[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

type ActiveCategory =
  | "bu"
  | "site"
  | "division"
  | "department"
  | "position"
  | "employee_type"
  | "employee_level";

type DraftFilters = Record<ActiveCategory, Set<string>>;

const parseSet = (val?: string) =>
  new Set(val && val !== "all" ? val.split(",").map((s) => s.trim()).filter(Boolean) : []);

export const EmployeesFilterDropdown = memo(function EmployeesFilterDropdown({
  filterBranch,
  setFilterBranch,
  filterWorkLocation = "all",
  setFilterWorkLocation = () => {},
  filterDivision = "",
  setFilterDivision = () => {},
  filterDept,
  setFilterDept,
  filterRole,
  setFilterRole,
  filterEmployeeType,
  setFilterEmployeeType,
  filterEmployeeLevel,
  setFilterEmployeeLevel,
  branches = [],
  workSites = [],
  divisions = [],
  depts = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [],
}: EmployeesFilterDropdownProps) {
  const [draftFilters, setDraftFilters] = useState<DraftFilters>(() => ({
    bu: parseSet(filterBranch),
    site: parseSet(filterWorkLocation),
    division: parseSet(filterDivision),
    department: parseSet(filterDept),
    position: parseSet(filterRole),
    employee_type: parseSet(filterEmployeeType),
    employee_level: parseSet(filterEmployeeLevel),
  }));

  // Re-synchronize drafts whenever external filters change
  useEffect(() => {
    setDraftFilters({
      bu: parseSet(filterBranch),
      site: parseSet(filterWorkLocation),
      division: parseSet(filterDivision),
      department: parseSet(filterDept),
      position: parseSet(filterRole),
      employee_type: parseSet(filterEmployeeType),
      employee_level: parseSet(filterEmployeeLevel),
    });
  }, [
    filterBranch,
    filterWorkLocation,
    filterDivision,
    filterDept,
    filterRole,
    filterEmployeeType,
    filterEmployeeLevel,
  ]);

  const hasActiveFilter = Boolean(
    filterBranch ||
      (filterWorkLocation && filterWorkLocation !== "all") ||
      filterDivision ||
      filterDept ||
      filterRole ||
      filterEmployeeType ||
      filterEmployeeLevel
  );

  const buOptions = useMemo<FilterOptionItem[]>(() => {
    return branches.map((b) => ({ id: b.id, label: b.name }));
  }, [branches]);

  const siteOptions = useMemo<FilterOptionItem[]>(() => {
    if (!workSites || workSites.length === 0) return [];
    return workSites.map((s) => {
      const bName = branches.find((b) => b.id === s.branch_id)?.name;
      return {
        id: s.id,
        label: s.name,
        fullLabel: bName ? `${bName} — ${s.name}` : s.name,
      };
    });
  }, [workSites, branches]);

  const divisionOptions = useMemo<FilterOptionItem[]>(() => {
    const unique = Array.from(
      new Set((divisions || []).filter(Boolean).map((d) => String(d).trim()))
    ).filter(Boolean);
    return unique.sort().map((d) => ({ id: d, label: d }));
  }, [divisions]);

  const deptOptions = useMemo<FilterOptionItem[]>(() => {
    const unique = Array.from(
      new Set((depts || []).filter(Boolean).map((d) => String(d).trim()))
    ).filter(Boolean);
    return unique.sort().map((d) => ({ id: d, label: d }));
  }, [depts]);

  const positionOptions = useMemo<FilterOptionItem[]>(
    () => positions.filter(Boolean).map((p) => ({ id: p, label: p })),
    [positions]
  );

  const typeOptions = useMemo<FilterOptionItem[]>(
    () => employeeTypes.filter(Boolean).map((t) => ({ id: t, label: t.replace(/_/g, " ") })),
    [employeeTypes]
  );

  const levelOptions = useMemo<FilterOptionItem[]>(
    () => employeeLevels.filter(Boolean).map((l) => ({ id: l, label: l })),
    [employeeLevels]
  );

  const handleToggleItem = useCallback((category: ActiveCategory, id: string) => {
    setDraftFilters((prev) => {
      const nextSet = new Set(prev[category]);
      if (nextSet.has(id)) {
        nextSet.delete(id);
      } else {
        nextSet.add(id);
      }
      return {
        ...prev,
        [category]: nextSet,
      };
    });
  }, []);

  const handleToggleAll = useCallback(
    (category: ActiveCategory, items: FilterOptionItem[]) => {
      setDraftFilters((prev) => {
        const currentSet = prev[category];
        const allSelected = items.length > 0 && items.every((i) => currentSet.has(i.id));
        const nextSet = new Set(currentSet);
        if (allSelected) {
          items.forEach((i) => nextSet.delete(i.id));
        } else {
          items.forEach((i) => nextSet.add(i.id));
        }
        return {
          ...prev,
          [category]: nextSet,
        };
      });
    },
    []
  );

  const handleResetCategory = useCallback((category: ActiveCategory) => {
    setDraftFilters((prev) => ({
      ...prev,
      [category]: new Set<string>(),
    }));
  }, []);

  const handleApply = useCallback(() => {
    setFilterBranch(Array.from(draftFilters.bu).join(","));
    setFilterWorkLocation?.(
      draftFilters.site.size > 0 ? Array.from(draftFilters.site).join(",") : "all"
    );
    setFilterDivision?.(Array.from(draftFilters.division).join(","));
    setFilterDept(Array.from(draftFilters.department).join(","));
    setFilterRole(Array.from(draftFilters.position).join(","));
    setFilterEmployeeType(Array.from(draftFilters.employee_type).join(","));
    setFilterEmployeeLevel(Array.from(draftFilters.employee_level).join(","));
  }, [
    draftFilters,
    setFilterBranch,
    setFilterWorkLocation,
    setFilterDivision,
    setFilterDept,
    setFilterRole,
    setFilterEmployeeType,
    setFilterEmployeeLevel,
  ]);

  const categories = useMemo<FilterCategoryItem[]>(
    () => [
      {
        id: "bu",
        label: "BU",
        items: buOptions,
        selectedSet: draftFilters.bu,
        count: draftFilters.bu.size,
        onToggleItem: (id) => handleToggleItem("bu", id),
        onToggleAll: () => handleToggleAll("bu", buOptions),
        onReset: () => handleResetCategory("bu"),
      },
      {
        id: "site",
        label: "Site",
        items: siteOptions,
        selectedSet: draftFilters.site,
        count: draftFilters.site.size,
        onToggleItem: (id) => handleToggleItem("site", id),
        onToggleAll: () => handleToggleAll("site", siteOptions),
        onReset: () => handleResetCategory("site"),
      },
      {
        id: "division",
        label: "Division",
        items: divisionOptions,
        selectedSet: draftFilters.division,
        count: draftFilters.division.size,
        onToggleItem: (id) => handleToggleItem("division", id),
        onToggleAll: () => handleToggleAll("division", divisionOptions),
        onReset: () => handleResetCategory("division"),
      },
      {
        id: "department",
        label: "Department",
        items: deptOptions,
        selectedSet: draftFilters.department,
        count: draftFilters.department.size,
        onToggleItem: (id) => handleToggleItem("department", id),
        onToggleAll: () => handleToggleAll("department", deptOptions),
        onReset: () => handleResetCategory("department"),
      },
      {
        id: "position",
        label: "Position",
        items: positionOptions,
        selectedSet: draftFilters.position,
        count: draftFilters.position.size,
        onToggleItem: (id) => handleToggleItem("position", id),
        onToggleAll: () => handleToggleAll("position", positionOptions),
        onReset: () => handleResetCategory("position"),
      },
      {
        id: "employee_type",
        label: "Employee Type",
        items: typeOptions,
        selectedSet: draftFilters.employee_type,
        count: draftFilters.employee_type.size,
        onToggleItem: (id) => handleToggleItem("employee_type", id),
        onToggleAll: () => handleToggleAll("employee_type", typeOptions),
        onReset: () => handleResetCategory("employee_type"),
      },
      {
        id: "employee_level",
        label: "Employee Level",
        items: levelOptions,
        selectedSet: draftFilters.employee_level,
        count: draftFilters.employee_level.size,
        onToggleItem: (id) => handleToggleItem("employee_level", id),
        onToggleAll: () => handleToggleAll("employee_level", levelOptions),
        onReset: () => handleResetCategory("employee_level"),
      },
    ],
    [
      draftFilters,
      buOptions,
      siteOptions,
      divisionOptions,
      deptOptions,
      positionOptions,
      typeOptions,
      levelOptions,
      handleToggleItem,
      handleToggleAll,
      handleResetCategory,
    ]
  );

  return (
    <HierarchicalFilterDropdown
      buttonLabel="Filter"
      hasActiveFilter={hasActiveFilter}
      categories={categories}
      onApply={handleApply}
    />
  );
});
