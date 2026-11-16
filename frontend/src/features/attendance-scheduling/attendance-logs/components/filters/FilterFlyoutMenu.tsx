import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect, useMemo, useCallback } from "react";
import type { ActiveCategory, FilterFlyoutMenuProps } from "./filterFlyoutTypes";
import { AttendanceFilterFlyoutPanel } from "./AttendanceFilterFlyoutPanel";
import { useFilterFlyoutOptions } from "./useFilterFlyoutOptions";
import { FilterCategoryList } from "./FilterCategoryList";

type DraftFilters = Record<ActiveCategory, Set<string>>;

const parseSet = (val?: string) =>
  new Set(val && val !== "all" ? val.split(",").map((s) => s.trim()).filter(Boolean) : []);

export const FilterFlyoutMenu = memo(function FilterFlyoutMenu({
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
  branches = [],
  workLocations = [],
  divisions = [],
  depts = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [],
  onOpenChange,
}: FilterFlyoutMenuProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ActiveCategory>("bu");
  const containerRef = useRef<HTMLDivElement>(null);
  const currentCategoryItems = useFilterFlyoutOptions({ branches, workLocations, divisions, depts, positions, employeeTypes, employeeLevels }, activeCategory);

  const [draftFilters, setDraftFilters] = useState<DraftFilters>(() => ({
    bu: parseSet(filterBranch),
    site: parseSet(filterWorkLocation),
    division: parseSet(filterDivision),
    department: parseSet(filterDepartment),
    position: parseSet(filterRole),
    employee_type: parseSet(filterEmploymentType),
    employee_level: parseSet(filterEmployeeLevel),
  }));

  // Re-synchronize drafts whenever the flyout is opened or external filters change
  useEffect(() => {
    if (isOpen) {
      setDraftFilters({
        bu: parseSet(filterBranch),
        site: parseSet(filterWorkLocation),
        division: parseSet(filterDivision),
        department: parseSet(filterDepartment),
        position: parseSet(filterRole),
        employee_type: parseSet(filterEmploymentType),
        employee_level: parseSet(filterEmployeeLevel),
      });
    }
  }, [isOpen, filterBranch, filterWorkLocation, filterDivision, filterDepartment, filterRole, filterEmploymentType, filterEmployeeLevel]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        onOpenChange?.(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onOpenChange]);

  const hasActiveFilter = Boolean(
    (filterBranch && filterBranch !== "all") ||
    (filterWorkLocation && filterWorkLocation !== "all") ||
    (filterDivision && filterDivision !== "all") ||
    (filterDepartment && filterDepartment !== "all") ||
    (filterRole && filterRole !== "all") ||
    (filterEmploymentType && filterEmploymentType !== "all") ||
    Boolean(filterEmployeeLevel)
  );

  const categories = useMemo(
    () => [
      { id: "bu" as const, label: "BU", count: draftFilters.bu.size, active: draftFilters.bu.size > 0 },
      { id: "site" as const, label: "Site", count: draftFilters.site.size, active: draftFilters.site.size > 0 },
      { id: "division" as const, label: "Division", count: draftFilters.division.size, active: draftFilters.division.size > 0 },
      { id: "department" as const, label: "Department", count: draftFilters.department.size, active: draftFilters.department.size > 0 },
      { id: "position" as const, label: "Position", count: draftFilters.position.size, active: draftFilters.position.size > 0 },
      { id: "employee_type" as const, label: "Employee Type", count: draftFilters.employee_type.size, active: draftFilters.employee_type.size > 0 },
      { id: "employee_level" as const, label: "Employee Level", count: draftFilters.employee_level.size, active: draftFilters.employee_level.size > 0 },
    ],
    [draftFilters]
  );

  const handleToggleItem = useCallback((id: string) => {
    setDraftFilters((prev) => {
      const nextSet = new Set(prev[activeCategory]);
      if (nextSet.has(id)) {
        nextSet.delete(id);
      } else {
        nextSet.add(id);
      }
      return {
        ...prev,
        [activeCategory]: nextSet,
      };
    });
  }, [activeCategory]);

  const handleToggleAll = useCallback(() => {
    setDraftFilters((prev) => {
      const currentSet = prev[activeCategory];
      const allSelected = currentCategoryItems.length > 0 && currentCategoryItems.every((i) => currentSet.has(i.id));
      const nextSet = new Set(currentSet);
      if (allSelected) {
        currentCategoryItems.forEach((i) => nextSet.delete(i.id));
      } else {
        currentCategoryItems.forEach((i) => nextSet.add(i.id));
      }
      return {
        ...prev,
        [activeCategory]: nextSet,
      };
    });
  }, [activeCategory, currentCategoryItems]);

  const handleApply = useCallback(() => {
    setFilterBranch(Array.from(draftFilters.bu, String).join(","));
    setFilterWorkLocation(draftFilters.site.size > 0 ? Array.from(draftFilters.site, String).join(",") : "all");
    setFilterDivision(draftFilters.division.size > 0 ? Array.from(draftFilters.division, String).join(",") : "all");
    setFilterDepartment(draftFilters.department.size > 0 ? Array.from(draftFilters.department, String).join(",") : "all");
    setFilterRole(draftFilters.position.size > 0 ? Array.from(draftFilters.position, String).join(",") : "all");
    setFilterEmploymentType(draftFilters.employee_type.size > 0 ? Array.from(draftFilters.employee_type, String).join(",") : "all");
    setFilterEmployeeLevel(Array.from(draftFilters.employee_level, String).join(","));
    setIsOpen(false);
    onOpenChange?.(false);
  }, [
    draftFilters,
    setFilterBranch,
    setFilterWorkLocation,
    setFilterDivision,
    setFilterDepartment,
    setFilterRole,
    setFilterEmploymentType,
    setFilterEmployeeLevel,
    onOpenChange,
  ]);

  const handleReset = useCallback(() => {
    setDraftFilters((prev) => ({
      ...prev,
      [activeCategory]: new Set<string>(),
    }));
  }, [activeCategory]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          onOpenChange?.(next);
        }}
        className={`h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
          isOpen || hasActiveFilter
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-white hover:bg-primary/5"
        }`}
      >
        <span>{$ui("Filter")}</span>
        <i className="ri-arrow-down-s-line text-xs opacity-90" />
      </button>

      {isOpen && (
        <div
          className="absolute left-0 top-full mt-2 flex max-w-[calc(100vw-2rem)] bg-white border border-border rounded shadow-xl z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
        >
          <AttendanceFilterFlyoutPanel
            items={currentCategoryItems}
            selectedSet={draftFilters[activeCategory]}
            onToggleItem={handleToggleItem}
            onToggleAll={handleToggleAll}
            onApply={handleApply}
            onReset={handleReset}
            categoryLabel={categories.find((c) => c.id === activeCategory)?.label}
          />

          <FilterCategoryList categories={categories} activeCategory={activeCategory} onSelect={setActiveCategory} />
        </div>
      )}
    </div>
  );
});
