import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useMemo } from "react";
import type { Employee } from "../types";
import type { BranchStaffSectionProps } from "./staff/types";
import { BranchStaffDeptGroup } from "./staff/BranchStaffDeptGroup";

export const BranchStaffSection = memo(function BranchStaffSection({
  deptGroups,
  empLoading,
  branchName,
}: BranchStaffSectionProps) {
  const $ui = useAppUiText();
  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState("");

  const toggleDept = (dept: string) => {
    setExpandedDepts((prev) => ({ ...prev, [dept]: !(prev[dept] ?? true) }));
  };

  const filteredGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return deptGroups;
    const result: Record<string, Employee[]> = {};
    for (const [dept, emps] of Object.entries(deptGroups)) {
      const matched = emps.filter(
        (e) =>
          `${e.last_name || ""} ${e.first_name || ""}`.toLowerCase().includes(term) ||
          (e.role && e.role.toLowerCase().includes(term)) ||
          (e.department && e.department.toLowerCase().includes(term)) ||
          (e.biometric_user_id && e.biometric_user_id.toLowerCase().includes(term))
      );
      if (matched.length > 0) result[dept] = matched;
    }
    return result;
  }, [deptGroups, searchTerm]);

  const allEmployees = useMemo(() => Object.values(deptGroups).flat(), [deptGroups]);
  const totalCount = allEmployees.length;
  const activeCount = allEmployees.filter((e) => (e.status || "active").toLowerCase() === "active").length;
  const totalDepts = Object.keys(deptGroups).length;

  return (
    <div className="p-4 sm:p-6 bg-white space-y-5">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-foreground tracking-tight">{$ui("Staff Directory")}</h3>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted text-foreground">
              {totalCount}{$ui("Total")}</span>
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
            <span>{totalDepts} {totalDepts === 1 ? $ui("Department") : $ui("Departments")}</span>
            <span>·</span>
            <span className="text-emerald-600 font-medium">{activeCount}{" "}{$ui("Active")}</span>
          </div>
        </div>

        {/* Search Filter */}
        {totalCount > 0 && (
          <div className="relative w-full md:w-72">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={$ui("Search by name, role, biometric ID...")}
              className="w-full pl-9 pr-8 py-2 bg-muted hover:bg-accent focus:bg-white border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0088cc] transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <i className="ri-close-circle-fill text-sm" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Directory Content */}
      {empLoading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-8 h-8 border-2 border-[#0088cc] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-muted-foreground font-medium">{$ui("Loading staff records...")}</p>
        </div>
      ) : Object.keys(filteredGroups).length === 0 ? (
        <div className="text-center py-12 bg-muted rounded-xl border border-dashed border-border">
          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mx-auto mb-2 text-muted-foreground">
            <i className="ri-user-search-line text-lg" />
          </div>
          <p className="text-xs font-semibold text-foreground">{$ui("No employees found")}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {searchTerm ? $ui("Try searching for a different name or role") : $ui("No staff members are assigned to this branch")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {Object.entries(filteredGroups).map(([dept, emps]) => (
            <BranchStaffDeptGroup
              key={dept}
              dept={dept}
              employees={emps}
              isExpanded={expandedDepts[dept] ?? true}
              onToggle={() => toggleDept(dept)}
              branchName={branchName}
            />
          ))}
        </div>
      )}
    </div>
  );
});
