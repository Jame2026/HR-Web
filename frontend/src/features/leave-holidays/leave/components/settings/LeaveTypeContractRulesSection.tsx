import React from "react";
import type { LeaveBalanceType } from "../../services/leaveSettingsService";
import {
  ContractChipPicker,
  LeaveTypeSectionCard,
  SegmentedToggle,
  ToggleField,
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
    <LeaveTypeSectionCard
      title="Leave Request Info"
      subtitle="Request settings and restrictions"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ContractChipPicker
            label="Not Allow for These Contract Types"
            selectId="leave-type-excluded-contract"
            contracts={excludedContractTypes}
            onChange={setExcludedContractTypes}
          />

          <ToggleField
            id="leave-type-allow-negative"
            label="Allow for Negative Balance"
            checked={allowNegativeBalance}
            onChange={setAllowNegativeBalance}
          />

          <SegmentedToggle
            label="Balance Type"
            value={balanceType}
            onChange={setBalanceType}
            options={[
              { value: "annual", label: "Annual Balance" },
              { value: "monthly", label: "Monthly Balance" },
            ]}
          />

          <ToggleField
            id="leave-type-request-in-advance"
            label="Request in Advance"
            checked={requestInAdvance}
            onChange={setRequestInAdvance}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ToggleField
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
