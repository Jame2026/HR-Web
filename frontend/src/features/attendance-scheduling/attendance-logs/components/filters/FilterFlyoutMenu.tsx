import { useStatusPreferences } from "../attendanceStatusPreferences";
import { filterCategories } from "../recordVisibility";
import { memo, useState, useEffect, useMemo, useCallback } from "react";
import type {
  ActiveCategory,
  FilterFlyoutMenuProps,
  FilterOptionItem,
} from "./filterFlyoutTypes";
import { useAllFilterFlyoutOptions } from "./useFilterFlyoutOptions";
import {
  HierarchicalFilterDropdown,
  type FilterCategoryItem,
} from "@/shared/components/ui/hierarchical-filter-dropdown";

type DraftFilters = Record<ActiveCategory, Set<string>>;

const parseSet = (val?: string) =>
  new Set(val && val !== "all" ? val.split(",").map((s) => s.trim()).filter(Boolean) : []);

export const FilterFlyoutMenu = memo(function FilterFlyoutMenu(props: Readonly<FilterFlyoutMenuProps>) {
  const optionsMap = useAllFilterFlyoutOptions({
    branches: props.branches ?? [], workLocations: props.workLocations ?? [],
    divisions: props.divisions ?? [], depts: props.depts ?? [], positions: props.positions ?? [],
    employeeTypes: props.employeeTypes ?? [], employeeLevels: props.employeeLevels ?? [],
  });
  return <EmployeeFilterMenu {...props} optionsMap={optionsMap} />;
});

export const EmployeeFilterMenu = memo(function EmployeeFilterMenu({
  buttonLabel = "Filter",
  buttonClassName,
  align = "start",
  onApplyFilters,
  filterBranch = "",
  setFilterBranch = () => {},
  filterWorkLocation = "all",
  setFilterWorkLocation = () => {},
  filterDivision = "all",
  setFilterDivision = () => {},
  filterDepartment = "all",
  setFilterDepartment = () => {},
  filterRole = "all",
  setFilterRole = () => {},
  filterEmploymentType = "all",
  setFilterEmploymentType = () => {},
  filterEmployeeLevel = "",
  setFilterEmployeeLevel = () => {},
  optionsMap,
  onOpenChange,
}: Readonly<FilterFlyoutMenuProps & { optionsMap: Record<ActiveCategory, FilterOptionItem[]> }>) {
  const { hiddenFilters, filters } = useStatusPreferences();
  useEffect(() => {
    if (!hiddenFilters) return;
    const controls: Record<ActiveCategory, [string, (value: string) => void, string]> = {
      bu: [filterBranch, setFilterBranch, ""],
      site: [filterWorkLocation, setFilterWorkLocation, "all"],
      division: [filterDivision, setFilterDivision, "all"],
      department: [filterDepartment, setFilterDepartment, "all"],
      position: [filterRole, setFilterRole, "all"],
      employee_type: [filterEmploymentType, setFilterEmploymentType, "all"],
      employee_level: [filterEmployeeLevel, setFilterEmployeeLevel, ""],
    };
    if (onApplyFilters) {
      if (!hiddenFilters.some(id => controls[id][0] !== controls[id][2])) return;
      const current = (id: ActiveCategory) => controls[id][hiddenFilters.includes(id) ? 2 : 0];
      onApplyFilters({
        branch: current("bu"), workLocation: current("site"), division: current("division"),
        department: current("department"), role: current("position"),
        employmentType: current("employee_type"), employeeLevel: current("employee_level"),
      });
      return;
    }
    for (const id of hiddenFilters) {
      const [value, setValue, fallback] = controls[id];
      if (value !== fallback) setValue(fallback);
    }
  }, [onApplyFilters, hiddenFilters, filterBranch, filterWorkLocation, filterDivision, filterDepartment, filterRole,
    filterEmploymentType, filterEmployeeLevel, setFilterBranch, setFilterWorkLocation, setFilterDivision,
    setFilterDepartment, setFilterRole, setFilterEmploymentType, setFilterEmployeeLevel]);

  const [draftFilters, setDraftFilters] = useState<DraftFilters>(() => ({
    bu: parseSet(filterBranch),
    site: parseSet(filterWorkLocation),
    division: parseSet(filterDivision),
    department: parseSet(filterDepartment),
    position: parseSet(filterRole),
    employee_type: parseSet(filterEmploymentType),
    employee_level: parseSet(filterEmployeeLevel),
  }));

  useEffect(() => {
    setDraftFilters({
      bu: parseSet(filterBranch),
      site: parseSet(filterWorkLocation),
      division: parseSet(filterDivision),
      department: parseSet(filterDepartment),
      position: parseSet(filterRole),
      employee_type: parseSet(filterEmploymentType),
      employee_level: parseSet(filterEmployeeLevel),
    });
  }, [
    filterBranch,
    filterWorkLocation,
    filterDivision,
    filterDepartment,
    filterRole,
    filterEmploymentType,
    filterEmployeeLevel,
  ]);

  const hasActiveFilter = Boolean(
    (filterBranch && filterBranch !== "all") ||
      (filterWorkLocation && filterWorkLocation !== "all") ||
      (filterDivision && filterDivision !== "all") ||
      (filterDepartment && filterDepartment !== "all") ||
      (filterRole && filterRole !== "all") ||
      (filterEmploymentType && filterEmploymentType !== "all") ||
      Boolean(filterEmployeeLevel)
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
    if (onApplyFilters) {
      const value = (category: ActiveCategory, fallback = "all") => Array.from(draftFilters[category]).join(",") || fallback;
      onApplyFilters({ branch: value("bu", ""), workLocation: value("site"), division: value("division"), department: value("department"), role: value("position"), employmentType: value("employee_type"), employeeLevel: value("employee_level", "") });
      return;
    }
    setFilterBranch(Array.from(draftFilters.bu).join(","));
    setFilterWorkLocation(
      draftFilters.site.size > 0 ? Array.from(draftFilters.site).join(",") : "all"
    );
    setFilterDivision(
      draftFilters.division.size > 0 ? Array.from(draftFilters.division).join(",") : "all"
    );
    setFilterDepartment(
      draftFilters.department.size > 0 ? Array.from(draftFilters.department).join(",") : "all"
    );
    setFilterRole(
      draftFilters.position.size > 0 ? Array.from(draftFilters.position).join(",") : "all"
    );
    setFilterEmploymentType(
      draftFilters.employee_type.size > 0
        ? Array.from(draftFilters.employee_type).join(",")
        : "all"
    );
    setFilterEmployeeLevel(Array.from(draftFilters.employee_level).join(","));
  }, [
    draftFilters,
    onApplyFilters,
    setFilterBranch,
    setFilterWorkLocation,
    setFilterDivision,
    setFilterDepartment,
    setFilterRole,
    setFilterEmploymentType,
    setFilterEmployeeLevel,
  ]);

  const categories = useMemo<FilterCategoryItem[]>(() => {
    return filterCategories.filter(item => !hiddenFilters?.includes(item.id)).map((cat) => {
      const items = optionsMap[cat.id] || [];
      return {
        id: cat.id,
        label: filters?.categoryLabels?.[cat.id] ?? cat.label,
        items,
        selectedSet: draftFilters[cat.id],
        count: draftFilters[cat.id].size,
        onToggleItem: (id) => handleToggleItem(cat.id, id),
        onToggleAll: () => handleToggleAll(cat.id, items),
        onReset: () => handleResetCategory(cat.id),
      };
    });
  }, [filters?.categoryLabels, hiddenFilters, optionsMap, draftFilters, handleToggleItem, handleToggleAll, handleResetCategory]);

  if (!categories.length) return null;
  return (
    <HierarchicalFilterDropdown
      buttonLabel={buttonLabel}
      buttonClassName={buttonClassName}
      align={align}
      hasActiveFilter={hasActiveFilter}
      categories={categories}
      onApply={handleApply}
      onOpenChange={onOpenChange}
    />
  );
});
