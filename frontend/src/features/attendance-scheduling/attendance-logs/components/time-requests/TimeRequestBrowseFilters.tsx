import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { HierarchicalFilterDropdown, type FilterCategoryItem } from "@/shared/components/ui/hierarchical-filter-dropdown";
import { useAllFilterFlyoutOptions, type FilterOptions } from "../filters/useFilterFlyoutOptions";
import type { useTimeRequestBrowseState } from "./useTimeRequestBrowseState";

type BrowseFilters = ReturnType<typeof useTimeRequestBrowseState>["browseFilters"];
type Category = "workLocation" | "department" | "role" | "status";
interface Props extends FilterOptions {
  filters: BrowseFilters;
  setFilters: Dispatch<SetStateAction<BrowseFilters>>;
}

/** Selected ids from a comma-separated filter value; empty for "all". */
const selectedValues = (value: string) => new Set(value === "all" ? [] : value.split(",").filter(Boolean));
const statuses = [
  { id: "ontime", label: "On Time" }, { id: "present", label: "Present" },
  { id: "absent", label: "Absent" }, { id: "late", label: "Late" },
  { id: "half_day", label: "Half Day" }, { id: "remote", label: "Remote" },
  { id: "holiday", label: "Holiday" }, { id: "early", label: "Early" },
  { id: "scheduled", label: "Scheduled" }, { id: "working", label: "Working" },
  { id: "leave", label: "Leave" },
];

/** The attendance browser's four categories, with draft changes applied together. */
export function TimeRequestBrowseFilters({ filters, setFilters, ...options }: Readonly<Props>) {
  const available = useAllFilterFlyoutOptions(options);
  const [draft, setDraft] = useState(filters);
  const definitions: { id: Category; label: string; items: typeof statuses }[] = [
    { id: "workLocation", label: "Site", items: available.site },
    { id: "department", label: "Departments", items: available.department },
    { id: "role", label: "Designations", items: available.position },
    { id: "status", label: "Attendance Status", items: statuses },
  ];
  const update = (id: Category, values: Set<string>) => {
    setDraft((previous) => ({ ...previous, [id]: [...values].join(",") || "all" }));
  };
  const categories: FilterCategoryItem[] = definitions.map(({ id, label, items }) => {
    const selectedSet = selectedValues(draft[id]);
    return {
      id, label, items, selectedSet, count: selectedSet.size,
      onToggleItem: (value) => {
        const next = new Set(selectedSet);
        if (next.has(value)) next.delete(value); else next.add(value);
        update(id, next);
      },
      onToggleAll: () => update(id, items.every((item) => selectedSet.has(item.id)) ? new Set() : new Set(items.map((item) => item.id))),
      onReset: () => update(id, new Set()),
    };
  });
  return (
    <HierarchicalFilterDropdown
      appearance="attendance-browser" align="end" buttonLabel="Filter"
      buttonClassName="!h-9 !rounded-full !border-[#3498db] !bg-[#3498db] !px-4 !text-sm !font-normal !text-white hover:!bg-[#2988c9]"
      categories={categories} hasActiveFilter={definitions.some(({ id }) => selectedValues(filters[id]).size > 0)}
      onOpenChange={(open) => { if (open) setDraft(filters); }}
      onApply={() => setFilters(draft)}
    />
  );
}
