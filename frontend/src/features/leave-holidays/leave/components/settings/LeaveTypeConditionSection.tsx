import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveTypeConditionSectionProps {
  eligibleFor: "both" | "male" | "female";
  setEligibleFor: (val: "both" | "male" | "female") => void;
}

export const LeaveTypeConditionSection: React.FC<LeaveTypeConditionSectionProps> = ({
  eligibleFor,
  setEligibleFor,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-xl border border-border p-5 sm:p-6 shadow-2xs space-y-4">
      <h2 className="text-xs font-bold text-primary uppercase tracking-wider mb-2">{$ui("Condition")}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
          {$ui("Eligible For (Entitlement Balance)")}
        </label>
        <div className="sm:col-span-2">
          <select
            value={eligibleFor}
            onChange={(e) => setEligibleFor(e.target.value as "both" | "male" | "female")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-xs cursor-pointer"
          >
            <option value="both">{$ui("Both (All Employees)")}</option>
            <option value="male">{$ui("Male Only")}</option>
            <option value="female">{$ui("Female Only")}</option>
          </select>
        </div>
      </div>
    </div>
  );
};
