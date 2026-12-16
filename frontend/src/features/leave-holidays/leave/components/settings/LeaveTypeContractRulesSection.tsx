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
    <LeaveTypeSectionCard id="section-contract-rules" title="Request Rules">
      <div className="space-y-5">
        <ContractTypeTable
          label="Contract types that can't request this leave"
          selectId="leave-type-excluded-contract"
          contracts={excludedContractTypes}
          onChange={setExcludedContractTypes}
        />

        <div className="space-y-4">
          <CheckboxField
            id="leave-type-allow-negative"
            label="Allow requests beyond the available balance"
            checked={allowNegativeBalance}
            onChange={setAllowNegativeBalance}
          />

          <RadioGroupField
            label="Balance Available"
            name="leave-type-balance-type"
            value={balanceType}
            onChange={setBalanceType}
            options={[
              { value: "monthly", label: "Earned to date" },
              { value: "annual", label: "Full year upfront" },
            ]}
          />

          <CheckboxField
            id="leave-type-request-in-advance"
            label="Must be requested in advance"
            checked={requestInAdvance}
            onChange={setRequestInAdvance}
          />

          <CheckboxField
            id="leave-type-require-attachment"
            label="Attachment required"
            checked={requireAttachment}
            onChange={setRequireAttachment}
          />
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
