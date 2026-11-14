import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { deptColors } from "../../constants";
import { compareBiometricIds } from "@/lib/biometricUtils";
import { BranchStaffRow } from "./BranchStaffRow";

interface BranchStaffDeptGroupProps {
  dept: string;
  employees: Employee[];
  isExpanded: boolean;
  onToggle: () => void;
  branchName?: string;
}

export const BranchStaffDeptGroup = memo(function BranchStaffDeptGroup({
  dept,
  employees,
  isExpanded,
  onToggle,
  branchName,
}: BranchStaffDeptGroupProps) {
  const $ui = useAppUiText();
  const sortedEmployees = [...employees].sort((a, b) => {
    const idComp = compareBiometricIds(a.biometric_user_id, b.biometric_user_id);
    if (idComp !== 0) return idComp;
    const nameA = `${a.last_name || ""} ${a.first_name || ""}`;
    const nameB = `${b.last_name || ""} ${b.first_name || ""}`;
    return nameA.localeCompare(nameB);
  });

  return (
    <div className="border border-border rounded-xl overflow-hidden bg-white shadow-2xs">
      {/* Department Header */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 bg-muted hover:bg-accent transition-colors text-left cursor-pointer border-b border-border select-none"
      >
        <div className="flex items-center gap-2.5">
          <span className={`w-2.5 h-2.5 rounded-full ${deptColors[dept] || "bg-slate-400"}`} />
          <span className="text-xs font-bold text-foreground tracking-wide uppercase">{dept}</span>
          <span className="text-[11px] font-semibold text-muted-foreground bg-white px-2 py-0.5 rounded-full border border-border">
            {employees.length} {employees.length === 1 ? $ui("staff") : $ui("staff")}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-muted-foreground">
          <span className="text-[11px] font-medium hidden sm:inline">
            {isExpanded ? $ui("Collapse") : $ui("Expand")}
          </span>
          <i
            className={`ri-arrow-down-s-line text-muted-foreground text-sm transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {/* Employee Rows */}
      {isExpanded && (
        <div className="divide-y divide-border bg-white">
          {sortedEmployees.map((emp) => (
            <BranchStaffRow key={emp.id} employee={emp} branchName={branchName} />
          ))}
        </div>
      )}
    </div>
  );
});
