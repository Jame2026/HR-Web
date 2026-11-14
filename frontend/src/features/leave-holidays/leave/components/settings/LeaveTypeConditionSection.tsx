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
    <div className="bg-white rounded-2xl border border-border p-5 sm:p-6 shadow-2xs space-y-4">
      <h2 className="text-xs font-extrabold text-primary uppercase tracking-wider mb-2">{$ui("Condition")}</h2>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <label className="md:col-span-3 text-xs font-bold text-foreground">{$ui("Eligible For (Entitlement Balance)")}</label>
        <div className="md:col-span-9">
          <select
            value={eligibleFor}
            onChange={(e) => setEligibleFor(e.target.value as "both" | "male" | "female")}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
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
