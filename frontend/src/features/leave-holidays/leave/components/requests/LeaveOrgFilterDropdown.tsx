import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import {
  EmployeesFilterFlyoutPanel,
  type FilterOptionItem,
} from "@/features/employees-hr/employees/components/filter/EmployeesFilterFlyoutPanel";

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
  const tx = useUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<LeaveFilterCategory>("bu");
  const containerRef = useRef<HTMLDivElement>(null);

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
    if (isOpen) setDraftFilters(buildDrafts());
  }, [isOpen, buildDrafts]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const hasActiveFilter = Boolean(
    buFilter || (siteFilter && siteFilter !== "all") || divisionFilter || departmentFilter || positionFilter
  );

  const categories = useMemo(
    () => [
      { id: "bu" as const, label: "BU", count: draftFilters.bu.size, active: draftFilters.bu.size > 0 },
      { id: "site" as const, label: "Site", count: draftFilters.site.size, active: draftFilters.site.size > 0 },
      { id: "division" as const, label: "Division", count: draftFilters.division.size, active: draftFilters.division.size > 0 },
      { id: "department" as const, label: "Department", count: draftFilters.department.size, active: draftFilters.department.size > 0 },
      { id: "position" as const, label: "Position", count: draftFilters.position.size, active: draftFilters.position.size > 0 },
    ],
    [draftFilters]
  );

  const optionSets = useMemo<Record<LeaveFilterCategory, FilterOptionItem[]>>(
    () => ({
      bu: toOptions(buOptions),
      site: toOptions(siteOptions),
      division: toOptions(divisions),
      department: toOptions(departments),
      position: toOptions(positions),
    }),
    [buOptions, siteOptions, divisions, departments, positions]
  );

  const currentCategoryItems = optionSets[activeCategory];

  const handleToggleItem = useCallback(
    (id: string) => {
      setDraftFilters((prev) => {
        const nextSet = new Set(prev[activeCategory]);
        if (nextSet.has(id)) nextSet.delete(id);
        else nextSet.add(id);
        return { ...prev, [activeCategory]: nextSet };
      });
    },
    [activeCategory]
  );

  const handleToggleAll = useCallback(() => {
    setDraftFilters((prev) => {
      const currentSet = prev[activeCategory];
      const allSelected =
        currentCategoryItems.length > 0 && currentCategoryItems.every((item) => currentSet.has(item.id));
      const nextSet = new Set(currentSet);
      if (allSelected) currentCategoryItems.forEach((item) => nextSet.delete(item.id));
      else currentCategoryItems.forEach((item) => nextSet.add(item.id));
      return { ...prev, [activeCategory]: nextSet };
    });
  }, [activeCategory, currentCategoryItems]);

  const handleApply = useCallback(() => {
    setBuFilter(toFilterValue(draftFilters.bu));
    setSiteFilter(toFilterValue(draftFilters.site, "all"));
    setDivisionFilter(toFilterValue(draftFilters.division));
    setDepartmentFilter(toFilterValue(draftFilters.department, "all"));
    setPositionFilter(toFilterValue(draftFilters.position));
    setIsOpen(false);
  }, [
    draftFilters,
    setBuFilter,
    setSiteFilter,
    setDivisionFilter,
    setDepartmentFilter,
    setPositionFilter,
  ]);

  const handleReset = useCallback(() => {
    setDraftFilters((prev) => ({ ...prev, [activeCategory]: new Set<string>() }));
  }, [activeCategory]);

  const activeCategoryLabel = categories.find((category) => category.id === activeCategory)?.label;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className={`h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
          isOpen || hasActiveFilter
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-card hover:bg-primary/5"
        }`}
      >
        <span>{tx("Filter")}</span>
        <i className="ri-arrow-down-s-line text-xs opacity-90" />
      </button>

      {isOpen && (
        <div
          onClick={(event) => event.stopPropagation()}
          className="absolute left-0 top-full mt-2 flex max-w-[calc(100vw-2rem)] bg-card border border-border rounded shadow-xl z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
        >
          <EmployeesFilterFlyoutPanel
            items={currentCategoryItems}
            selectedSet={draftFilters[activeCategory]}
            onToggleItem={handleToggleItem}
            onToggleAll={handleToggleAll}
            onApply={handleApply}
            onReset={handleReset}
            categoryLabel={activeCategoryLabel ? tx(activeCategoryLabel) : undefined}
          />

          <div className="w-36 py-1 bg-card">
            {categories.map((category) => {
              const isActive = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onMouseEnter={() => setActiveCategory(category.id)}
                  onClick={() => setActiveCategory(category.id)}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    isActive ? "bg-muted text-foreground font-semibold" : "text-foreground hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{tx(category.label)}</span>
                    {category.active && (
                      <span className="px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full leading-none shrink-0">
                        {category.count}
                      </span>
                    )}
                  </div>
                  <i
                    className={`ri-arrow-left-s-fill text-xs transition-colors ${
                      isActive ? "text-muted-foreground" : "text-slate-300"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
