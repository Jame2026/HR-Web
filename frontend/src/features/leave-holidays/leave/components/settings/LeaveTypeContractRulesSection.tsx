import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { AVAILABLE_CONTRACT_TYPES } from "../../hooks/useLeaveSettings";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface LeaveTypeContractRulesSectionProps {
  excludedContractTypes: string[];
  setExcludedContractTypes: React.Dispatch<React.SetStateAction<string[]>>;
  requestInAdvance: boolean;
  setRequestInAdvance: (val: boolean) => void;
  requireAttachment: boolean;
  setRequireAttachment: (val: boolean) => void;
}

export const LeaveTypeContractRulesSection: React.FC<LeaveTypeContractRulesSectionProps> = ({
  excludedContractTypes,
  setExcludedContractTypes,
  requestInAdvance,
  setRequestInAdvance,
  requireAttachment,
  setRequireAttachment,
}) => {
  const $ui = useAppUiText();
  const [selectedContract, setSelectedContract] = useState("");
  const [showContractPicker, setShowContractPicker] = useState(false);

  const handleAddContract = () => {
    if (!selectedContract || excludedContractTypes.includes(selectedContract)) return;
    setExcludedContractTypes((prev) => [...prev, selectedContract]);
    setSelectedContract("");
    setShowContractPicker(false);
  };

  const handleRemoveContract = (name: string) => {
    setExcludedContractTypes((prev) => prev.filter((c) => c !== name));
  };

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
      <div className="space-y-[14px]">
        {showContractPicker && (
          <div id="leave-type-contract-picker" className="rounded-lg border border-border bg-muted/40 p-3">
            <FieldRow label="Contract Type" htmlFor="leave-type-excluded-contract">
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                <select
                  id="leave-type-excluded-contract"
                  name="excluded_contract_type"
                  value={selectedContract}
                  onChange={(e) => setSelectedContract(e.target.value)}
                  className="h-[36px] min-w-0 flex-1 cursor-pointer rounded-[6px] border border-slate-200 bg-white text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background"
                >
                  <option value="">{$ui("Select contract type...")}</option>
                  {AVAILABLE_CONTRACT_TYPES.filter((c) => !excludedContractTypes.includes(c)).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddContract}
                  disabled={!selectedContract}
                  className="text-xs font-semibold"
                >
                  {$ui("Add")}
                </Button>
              </div>
            </FieldRow>
          </div>
        )}

        <p className="text-sm text-muted-foreground">{$ui("Not allow for these contract types:")}</p>
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs font-semibold text-foreground">
              <tr>
                <th className="w-16 px-3.5 py-2.5 font-semibold text-muted-foreground">{$ui("No.")}</th>
                <th className="px-3.5 py-2.5 font-semibold text-muted-foreground">{$ui("Contract Type")}</th>
                <th className="w-20 px-3.5 py-2.5 text-right font-semibold text-muted-foreground">{$ui("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {excludedContractTypes.length === 0 ? (
                <tr>
                  <td colSpan={3} className="p-4 text-center text-muted-foreground">{$ui("No records found")}</td>
                </tr>
              ) : (
                excludedContractTypes.map((type, idx) => (
                  <tr key={type} className="transition-colors hover:bg-muted/40">
                    <td className="px-3.5 py-2 font-semibold text-muted-foreground">{idx + 1}</td>
                    <td className="px-3.5 py-2 font-medium text-foreground">{type}</td>
                    <td className="px-3.5 py-2 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleRemoveContract(type)}
                        className="text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40"
                      >
                        <AppIcon className="ri-delete-bin-line size-4" />
                        <span className="sr-only">{$ui("Delete")}</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-2 pt-2">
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
          <div>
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
      </div>
    </LeaveFormSection>
  );
};
