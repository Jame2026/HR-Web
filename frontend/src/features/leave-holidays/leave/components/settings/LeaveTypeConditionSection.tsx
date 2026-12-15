import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import {
  FORM_SELECT_CLASS,
  FormRow,
  LeaveTypeSectionCard,
} from "./LeaveTypeFormControls";
import type { LeaveEligibility } from "../../services/leaveSettingsService";

interface LeaveTypeConditionSectionProps {
  eligibleFor: LeaveEligibility;
  setEligibleFor: (val: LeaveEligibility) => void;
}

export const LeaveTypeConditionSection: React.FC<LeaveTypeConditionSectionProps> = ({
  eligibleFor,
  setEligibleFor,
}) => {
  const $ui = useAppUiText();
  return (
    <LeaveTypeSectionCard id="section-condition" title="CONDITION">
      <FormRow label="Eligible For (Entitlement Balance)" htmlFor="leave-type-eligible-for">
        <select
          id="leave-type-eligible-for"
          name="eligible_for"
          value={eligibleFor}
          onChange={(e) => setEligibleFor(e.target.value as LeaveEligibility)}
          className={FORM_SELECT_CLASS}
        >
          <option value="both">{$ui("Both (All Employees)")}</option>
          <option value="male">{$ui("Male Only")}</option>
          <option value="female">{$ui("Female Only")}</option>
        </select>
      </FormRow>
    </LeaveTypeSectionCard>
  );
};
