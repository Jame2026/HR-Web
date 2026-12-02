import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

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
    <LeaveFormSection title="Condition">
      <FieldRow label="Eligible For (Entitlement Balance)" htmlFor="leave-type-eligible-for">
        <select
          id="leave-type-eligible-for"
          name="eligible_for"
          value={eligibleFor}
          onChange={(e) => setEligibleFor(e.target.value as "both" | "male" | "female")}
          className="h-[36px] w-full cursor-pointer rounded-[6px] border border-slate-200 bg-white text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background"
        >
          <option value="both">{$ui("Both (All Employees)")}</option>
          <option value="male">{$ui("Male Only")}</option>
          <option value="female">{$ui("Female Only")}</option>
        </select>
      </FieldRow>
    </LeaveFormSection>
  );
};
