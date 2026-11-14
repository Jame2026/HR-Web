import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface EmployeeFilterCardProps {
  isEmployeeScoped: boolean;
  isNameScoped: boolean;
  employeeSearch: string;
  setEmployeeSearch: (name: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (dept: string) => void;
  branchFilter: string;
  setBranchFilter: (branch: string) => void;
  departments: string[];
  branches: string[];
}

export const EmployeeFilterCard = memo(function EmployeeFilterCard({
  isEmployeeScoped,
  isNameScoped,
  employeeSearch,
  setEmployeeSearch,
  departmentFilter,
  setDepartmentFilter,
  branchFilter,
  setBranchFilter,
  departments,
  branches,
}: EmployeeFilterCardProps) {
  const $ui = useAppUiText();
  if (!isEmployeeScoped) {
    return (
      <div className="p-4 bg-muted">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <i className="ri-information-line text-muted-foreground text-sm" />
          <span>{$ui("No employee filters for this report")}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Staff & Hierarchy")}</label>
        {(employeeSearch || departmentFilter || branchFilter) && (
          <button
            onClick={() => {
              setEmployeeSearch("");
              setDepartmentFilter("");
              setBranchFilter("");
            }}
            className="text-[11px] text-primary font-medium hover:underline cursor-pointer"
          >{$ui("Clear")}</button>
        )}
      </div>

      {/* Employee Search */}
      {isNameScoped && (
        <div>
          <label className="text-xs font-semibold text-foreground mb-1 block">{$ui("Employee Name")}</label>
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              placeholder={$ui("Filter by name...")}
              className="w-full pl-8 pr-7 py-1.5 bg-muted hover:bg-accent border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors"
            />
            {employeeSearch && (
              <button
                type="button"
                onClick={() => setEmployeeSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <i className="ri-close-circle-fill text-xs" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Department Filter */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-1 block">{$ui("Department")}</label>
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="w-full px-2.5 py-1.5 bg-muted hover:bg-accent border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white cursor-pointer transition-colors"
        >
          <option value="">{$ui("All Departments")}</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Branch Filter */}
      {branches.length > 1 && (
        <div>
          <label className="text-xs font-semibold text-foreground mb-1 block">{$ui("Branch / Location")}</label>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-muted hover:bg-accent border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white cursor-pointer transition-colors"
          >
            <option value="">{$ui("All Branches")}</option>
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
});
