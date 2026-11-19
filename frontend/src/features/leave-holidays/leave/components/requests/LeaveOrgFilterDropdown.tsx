import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  EmployeesFilterFlyoutPanel,
  type FilterOptionItem,
} from "@/features/employees-hr/employees/components/filter/EmployeesFilterFlyoutPanel";
import {
  HierarchicalFilterDropdown,
  type FilterCategoryItem,
} from "@/shared/components/ui/hierarchical-filter-dropdown";

type LeaveFilterCategory = "bu" | "site" | "division" | "department" | "position";

type DraftFilters = Record<LeaveFilterCategory, Set<string>>;

interface LeaveOrgFilterDropdownProps {
  buFilter: string;
  setBuFilter: (value: string) => void;
  siteFilter: string;
  setSiteFilter: (value: string) => void;
  divisionFilter: string;
  setDivisionFilter: (value: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (value: string) => void;
  positionFilter: string;
  setPositionFilter: (value: string) => void;
  buOptions: string[];
  siteOptions: string[];
  divisions: string[];
  departments: string[];
  positions: string[];
}

function parseSet(value?: string): Set<string> {
  if (!value || value === "all") return new Set<string>();
  return new Set(
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function toFilterValue(values: Set<string>, emptyValue: string | null = ""): string {
  if (values.size === 0) return emptyValue ?? "";
  return Array.from(values).join(",");
}

function toOptions(values: string[]): FilterOptionItem[] {
  return values.filter(Boolean).map((value) => ({ id: value, label: value }));
}

export const LeaveOrgFilterDropdown = memo(function LeaveOrgFilterDropdown({
  buFilter,
  setBuFilter,
  siteFilter,
  setSiteFilter,
  divisionFilter,
  setDivisionFilter,
  departmentFilter,
  setDepartmentFilter,
  positionFilter,
  setPositionFilter,
  buOptions,
  siteOptions,
  divisions,
  departments,
  positions,
}: LeaveOrgFilterDropdownProps) {
  const buildDrafts = useCallback(
    (): DraftFilters => ({
      bu: parseSet(buFilter),
      site: parseSet(siteFilter),
      division: parseSet(divisionFilter),
      department: parseSet(departmentFilter),
      position: parseSet(positionFilter),
    }),
    [buFilter, siteFilter, divisionFilter, departmentFilter, positionFilter]
  );

  const [draftFilters, setDraftFilters] = useState<DraftFilters>(buildDrafts);

  useEffect(() => {
    setDraftFilters(buildDrafts());
  }, [buildDrafts]);

  const hasActiveFilter = Boolean(
    buFilter ||
      (siteFilter && siteFilter !== "all") ||
      divisionFilter ||
      departmentFilter ||
      positionFilter
  );

  const handleToggleItem = useCallback((category: LeaveFilterCategory, id: string) => {
    setDraftFilters((prev) => {
      const next = new Set(prev[category]);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, [category]: next };
    });
  }, []);

  const handleToggleAll = useCallback(
    (category: LeaveFilterCategory, items: FilterOptionItem[]) => {
      setDraftFilters((prev) => {
        const currentSet = prev[category];
        const allSelected = items.length > 0 && items.every((item) => currentSet.has(item.id));
        const nextSet = new Set(currentSet);
        if (allSelected) {
          items.forEach((item) => nextSet.delete(item.id));
        } else {
          items.forEach((item) => nextSet.add(item.id));
        }
        return { ...prev, [category]: nextSet };
      });
    },
    []
  );

  const handleResetCategory = useCallback((category: LeaveFilterCategory) => {
    setDraftFilters((prev) => ({ ...prev, [category]: new Set<string>() }));
  }, []);

  const handleApply = useCallback(() => {
    setBuFilter(toFilterValue(draftFilters.bu));
    setSiteFilter(toFilterValue(draftFilters.site, "all"));
    setDivisionFilter(toFilterValue(draftFilters.division));
    setDepartmentFilter(toFilterValue(draftFilters.department));
    setPositionFilter(toFilterValue(draftFilters.position));
  }, [
    draftFilters,
    setBuFilter,
    setSiteFilter,
    setDivisionFilter,
    setDepartmentFilter,
    setPositionFilter,
  ]);

  const categories = useMemo<FilterCategoryItem[]>(() => {
    const buItems = toOptions(buOptions);
    const siteItems = toOptions(siteOptions);
    const divItems = toOptions(divisions);
    const deptItems = toOptions(departments);
    const posItems = toOptions(positions);

    return [
      {
        id: "bu",
        label: "BU",
        items: buItems,
        selectedSet: draftFilters.bu,
        count: draftFilters.bu.size,
        onToggleItem: (id) => handleToggleItem("bu", id),
        onToggleAll: () => handleToggleAll("bu", buItems),
        onReset: () => handleResetCategory("bu"),
      },
      {
        id: "site",
        label: "Site",
        items: siteItems,
        selectedSet: draftFilters.site,
        count: draftFilters.site.size,
        onToggleItem: (id) => handleToggleItem("site", id),
        onToggleAll: () => handleToggleAll("site", siteItems),
        onReset: () => handleResetCategory("site"),
      },
      {
        id: "division",
        label: "Division",
        items: divItems,
        selectedSet: draftFilters.division,
        count: draftFilters.division.size,
        onToggleItem: (id) => handleToggleItem("division", id),
        onToggleAll: () => handleToggleAll("division", divItems),
        onReset: () => handleResetCategory("division"),
      },
      {
        id: "department",
        label: "Department",
        items: deptItems,
        selectedSet: draftFilters.department,
        count: draftFilters.department.size,
        onToggleItem: (id) => handleToggleItem("department", id),
        onToggleAll: () => handleToggleAll("department", deptItems),
        onReset: () => handleResetCategory("department"),
      },
      {
        id: "position",
        label: "Position",
        items: posItems,
        selectedSet: draftFilters.position,
        count: draftFilters.position.size,
        onToggleItem: (id) => handleToggleItem("position", id),
        onToggleAll: () => handleToggleAll("position", posItems),
        onReset: () => handleResetCategory("position"),
      },
    ];
  }, [
    buOptions,
    siteOptions,
    divisions,
    departments,
    positions,
    draftFilters,
    handleToggleItem,
    handleToggleAll,
    handleResetCategory,
  ]);

  return (
    <HierarchicalFilterDropdown
      buttonLabel="Filter"
      hasActiveFilter={hasActiveFilter}
      categories={categories}
      onApply={handleApply}
    />
  );
});
