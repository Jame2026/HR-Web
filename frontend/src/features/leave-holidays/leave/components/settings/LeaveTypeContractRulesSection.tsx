import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { LeaveBalanceType } from "../../services/leaveSettingsService";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { ContractTypeListEditor } from "./ContractTypeListEditor";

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
  const $ui = useAppUiText();
  const [showContractPicker, setShowContractPicker] = useState(false);

  return (
    <LeaveFormSection
      title="Leave Request Info"
      headerExtra={(
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowContractPicker(!showContractPicker)}
          aria-expanded={showContractPicker}
          aria-controls="leave-type-contract-picker"
          className="gap-1.5 text-xs font-semibold"
        >
          <AppIcon className="ri-add-line size-3.5" />
          <span>{$ui("Add Contract Type")}</span>
        </Button>
      )}
    >
      <div className="space-y-4">
        <ContractTypeListEditor
          label="Not allow for these contract types:"
          pickerId="leave-type-contract-picker"
          selectId="leave-type-excluded-contract"
          contracts={excludedContractTypes}
          onChange={setExcludedContractTypes}
          showPicker={showContractPicker}
          onTogglePicker={setShowContractPicker}
        />

        <FieldRow label="Balance Calculation" htmlFor="leave-type-balance-type">
          <div className="flex flex-wrap gap-4 py-1">
            {(
              [
                { value: "annual", label: "Use Annual Balance" },
                { value: "monthly", label: "Use Monthly Balance" },
              ] as const
            ).map((opt) => (
              <label
                key={opt.value}
                className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0"
              >
                <input
                  type="radio"
                  name="balance_type"
                  value={opt.value}
                  checked={balanceType === opt.value}
                  onChange={() => setBalanceType(opt.value)}
                  className="size-4 accent-[#0284c7]"
                />
                <span>{$ui(opt.label)}</span>
              </label>
            ))}
          </div>
        </FieldRow>

        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
            <input
              type="checkbox"
              name="allow_negative_balance"
              checked={allowNegativeBalance}
              onChange={(e) => setAllowNegativeBalance(e.target.checked)}
              className="size-4 rounded accent-[#0284c7]"
            />
            <span>{$ui("Allow for Negative Balance")}</span>
          </label>
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
            <input
              type="checkbox"
              name="request_in_advance"
              checked={requestInAdvance}
              onChange={(e) => setRequestInAdvance(e.target.checked)}
              className="size-4 rounded accent-[#0284c7]"
            />
            <span>{$ui("Request In Advance")}</span>
          </label>
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
            <input
              type="checkbox"
              name="require_attachment"
              checked={requireAttachment}
              onChange={(e) => setRequireAttachment(e.target.checked)}
              className="size-4 rounded accent-[#0284c7]"
            />
            <span>{$ui("Require Attachment")}</span>
          </label>
        </div>
      </div>
    </LeaveFormSection>
  );
};
