import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface BranchFiltersProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filterStatus: string;
  setFilterStatus: (status: string) => void;
}

export const BranchFilters = memo(function BranchFilters({
  searchTerm,
  setSearchTerm,
  filterStatus,
  setFilterStatus,
}: BranchFiltersProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      <div className="relative flex-1">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
        <input
          type="text"
          placeholder={$ui("Search BU, location, manager...")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-white"
        />
      </div>
      <select
        value={filterStatus}
        onChange={(e) => setFilterStatus(e.target.value)}
        className="px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-white cursor-pointer"
      >
        <option value="all">{$ui("All Status")}</option>
        <option value="active">{$ui("Active")}</option>
        <option value="inactive">{$ui("Inactive")}</option>
      </select>
    </div>
  );
});
