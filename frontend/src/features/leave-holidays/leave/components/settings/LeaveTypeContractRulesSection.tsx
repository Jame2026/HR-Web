import React from "react";
import type {
  AdvanceNoticeRule,
  AttachmentRule,
  LeaveBalanceType,
} from "../../services/leaveSettingsService";
import { LeaveTypeRangeRulesTable } from "./LeaveTypeRangeRulesTable";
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
  advanceNoticeRules: AdvanceNoticeRule[];
  setAdvanceNoticeRules: (rules: AdvanceNoticeRule[]) => void;
  attachmentRules: AttachmentRule[];
  setAttachmentRules: (rules: AttachmentRule[]) => void;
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
  advanceNoticeRules,
  setAdvanceNoticeRules,
  attachmentRules,
  setAttachmentRules,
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
            id="leave-type-request-in-advance"
            label="Must be requested in advance"
            checked={requestInAdvance}
            onChange={setRequestInAdvance}
          />
          {requestInAdvance && (
            <LeaveTypeRangeRulesTable
              idPrefix="leave-type-advance-rule"
              rules={advanceNoticeRules}
              onChange={setAdvanceNoticeRules}
              emptyRule={{ from_days: 0, to_days: 0, business_days: 0 }}
              columns={[
                { key: "from_days", label: "From (days deducted)", allowDecimal: true, max: 366 },
                { key: "to_days", label: "To (days deducted)", allowDecimal: true, max: 366 },
                { key: "business_days", label: "Business Days Notice", max: 365 },
              ]}
              hint="A request deducting From to To days must be made this many working days before it starts. To 0 means no upper limit. With no rows, the start date cannot be in the past. HR is not limited."
            />
          )}

          <CheckboxField
            id="leave-type-require-attachment"
            label="Attachment required"
            checked={requireAttachment}
            onChange={setRequireAttachment}
          />
          {requireAttachment && (
            <LeaveTypeRangeRulesTable
              idPrefix="leave-type-attachment-rule"
              rules={attachmentRules}
              onChange={setAttachmentRules}
              emptyRule={{ from_days: 0, to_days: 0 }}
              columns={[
                { key: "from_days", label: "From (days deducted)", allowDecimal: true, max: 366 },
                { key: "to_days", label: "To (days deducted)", allowDecimal: true, max: 366 },
              ]}
              hint="An attachment is needed when the days deducted fall in one of these ranges. To 0 means no upper limit. With no rows, every request needs one."
            />
          )}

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
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
