import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface Props {
  currentBranchName?: string | null;
  currentRole?: string | null;
  currentDepartment?: string | null;
  newRole: string;
  onNewRoleChange: (val: string) => void;
  newGrade: string;
  onNewGradeChange: (val: string) => void;
  salaryIncrease: string;
  onSalaryIncreaseChange: (val: string) => void;
}

export const PromoteFields: React.FC<Props> = ({
  currentBranchName,
  currentRole,
  currentDepartment,
  newRole,
  onNewRoleChange,
  newGrade,
  onNewGradeChange,
  salaryIncrease,
  onSalaryIncreaseChange,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3">
      {/* Dynamic BU & Role Snapshot */}
      <div className="p-3 rounded-xl border border-purple-200 dark:border-purple-900/60 bg-purple-50/60 dark:bg-purple-950/30 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold shadow-xs">
            <i className="ri-building-line text-sm" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400">{$ui("Current Business Unit (BU)")}</div>
            <div className="font-extrabold text-foreground text-xs flex items-center gap-1.5 mt-0.5">
              <span>{currentBranchName || $ui("Main Headquarters")}</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300">{$ui("Active BU")}</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase font-bold text-muted-foreground">{$ui("Current Position")}</div>
          <div className="font-bold text-foreground text-xs mt-0.5">
            {currentRole || $ui("Staff")}{currentDepartment ? $ui("· {{value0}}", { value0: (currentDepartment) }) : ""}
          </div>
        </div>
      </div>

      {/* Promotion Form Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("New Promoted Title")}<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={newRole}
            placeholder={$ui("e.g. Lead Technical Architect")}
            onChange={(e) => onNewRoleChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Career Grade / Level")}</label>
          <select
            value={newGrade}
            onChange={(e) => onNewGradeChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
          >
            <option value="L2 - Associate">{$ui("L2 - Associate")}</option>
            <option value="L3 - Senior">{$ui("L3 - Senior")}</option>
            <option value="L4 - Lead / Specialist">{$ui("L4 - Lead / Specialist")}</option>
            <option value="L5 - Manager / Director">{$ui("L5 - Manager / Director")}</option>
            <option value="L6 - Executive">{$ui("L6 - Executive")}</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Salary Increase ($)")}</label>
          <input
            type="number"
            value={salaryIncrease}
            placeholder="e.g. 250"
            onChange={(e) => onSalaryIncreaseChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
          />
        </div>
      </div>
    </div>
  );
};
