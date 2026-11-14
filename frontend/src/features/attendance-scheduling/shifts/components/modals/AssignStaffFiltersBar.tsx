import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface AssignStaffFiltersBarProps {
  assignSearch: string;
  setAssignSearch: (q: string) => void;
  assignDeptFilter: string;
  setAssignDeptFilter: (d: string) => void;
  departments: string[];
  totalEmployees: number;
}

export const AssignStaffFiltersBar = memo(function AssignStaffFiltersBar({
  assignSearch,
  setAssignSearch,
  assignDeptFilter,
  setAssignDeptFilter,
  departments,
  totalEmployees,
}: AssignStaffFiltersBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
        <input
          type="text"
          value={assignSearch}
          onChange={(e) => setAssignSearch(e.target.value)}
          placeholder={$ui("Search employee by name, department, or role...")}
          className="w-full pl-8 pr-7 py-2 bg-muted border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:bg-white focus:border-primary transition-colors"
        />
        {assignSearch && (
          <button
            type="button"
            onClick={() => setAssignSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>
      <select
        value={assignDeptFilter}
        onChange={(e) => setAssignDeptFilter(e.target.value)}
        className="px-3 py-2 border border-border rounded-xl text-xs bg-white text-foreground font-medium focus:outline-none focus:border-primary cursor-pointer shrink-0"
      >
        <option value="all">{$ui("All Departments (")}{totalEmployees})</option>
        {departments.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
    </div>
  );
});
