import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import {
  FormRow,
  FormSelect,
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
    <LeaveTypeSectionCard id="section-condition" title="Eligibility">
      <FormRow label="Available To" htmlFor="leave-type-eligible-for">
        <FormSelect
          id="leave-type-eligible-for"
          value={eligibleFor}
          onChange={(val) => setEligibleFor(val as LeaveEligibility)}
          options={[
            { value: "both", label: "All employees" },
            { value: "male", label: "Male employees only" },
            { value: "female", label: "Female employees only" },
          ]}
        />
      </FormRow>
    </LeaveTypeSectionCard>
  );
};
