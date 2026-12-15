import React from "react";
import type { LeaveBalanceType } from "../../services/leaveSettingsService";
import {
  CheckboxField,
  ContractTypeTable,
  LeaveTypeSectionCard,
  RadioGroupField,
} from "./LeaveTypeFormControls";

interface LeaveTypeContractRulesSectionProps {
  excludedContractTypes: string[];
  setExcludedContractTypes: React.Dispatch<React.SetStateAction<string[]>>;
  requestInAdvance: boolean;
  setRequestInAdvance: (val: boolean) => void;
  requireAttachment: boolean;
  setRequireAttachment: (val: boolean) => void;
  allowNegativeBalance: boolean;
  setAllowNegativeBalance: (val: boolean) => void;
  balanceType: LeaveBalanceType;
  setBalanceType: (val: LeaveBalanceType) => void;
}

export const LeaveTypeContractRulesSection: React.FC<LeaveTypeContractRulesSectionProps> = ({
  excludedContractTypes,
  setExcludedContractTypes,
  requestInAdvance,
  setRequestInAdvance,
  requireAttachment,
  setRequireAttachment,
  allowNegativeBalance,
  setAllowNegativeBalance,
  balanceType,
  setBalanceType,
}) => {
  return (
    <LeaveTypeSectionCard id="section-contract-rules" title="LEAVE REQUEST INFO">
      <div className="space-y-5">
        <ContractTypeTable
          label="Not Allow for These Contract Types"
          selectId="leave-type-excluded-contract"
          contracts={excludedContractTypes}
          onChange={setExcludedContractTypes}
        />

        <div className="space-y-4">
          <CheckboxField
            id="leave-type-allow-negative"
            label="Allow for Negative Balance"
            checked={allowNegativeBalance}
            onChange={setAllowNegativeBalance}
          />

          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
            <span aria-hidden="true" className="hidden shrink-0 md:block md:w-[210px]" />
            <RadioGroupField
              name="leave-type-balance-type"
              value={balanceType}
              onChange={setBalanceType}
              options={[
                { value: "monthly", label: "Use Monthly Balance" },
                { value: "annual", label: "Use Annual Balance" },
              ]}
            />
          </div>

          <CheckboxField
            id="leave-type-request-in-advance"
            label="Request in Advance"
            checked={requestInAdvance}
            onChange={setRequestInAdvance}
          />

          <CheckboxField
            id="leave-type-require-attachment"
            label="Require Attachment"
            checked={requireAttachment}
            onChange={setRequireAttachment}
          />
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
