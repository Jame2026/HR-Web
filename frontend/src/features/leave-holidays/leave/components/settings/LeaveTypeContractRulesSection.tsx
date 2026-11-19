import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { AVAILABLE_CONTRACT_TYPES } from "../../hooks/useLeaveSettings";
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
    <div className="bg-white rounded-xl border border-border p-5 sm:p-6 shadow-2xs space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Leave Request Info")}</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowContractPicker(!showContractPicker)}
          className="text-xs font-semibold gap-1.5"
        >
          <AppIcon className="ri-add-line size-3.5" />
          <span>{$ui("Add Contract Type")}</span>
        </Button>
      </div>

      {showContractPicker && (
        <div className="flex items-center gap-2 p-3 bg-muted/40 border border-border rounded-lg">
          <select
            value={selectedContract}
            onChange={(e) => setSelectedContract(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary shadow-xs cursor-pointer"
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
      )}

      <p className="text-xs text-muted-foreground">{$ui("Not allow for these contract types:")}</p>
      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/50 border-b border-border text-foreground font-semibold text-xs">
            <tr>
              <th className="py-2.5 px-3.5 w-16 font-semibold text-muted-foreground">{$ui("No.")}</th>
              <th className="py-2.5 px-3.5 font-semibold text-muted-foreground">{$ui("Contract Type")}</th>
              <th className="py-2.5 px-3.5 text-right w-20 font-semibold text-muted-foreground">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {excludedContractTypes.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-4 text-center text-muted-foreground">{$ui("No records found")}</td>
              </tr>
            ) : (
              excludedContractTypes.map((type, idx) => (
                <tr key={type} className="hover:bg-muted/40 transition-colors">
                  <td className="py-2 px-3.5 font-semibold text-muted-foreground">{idx + 1}</td>
                  <td className="py-2 px-3.5 font-medium text-foreground">{type}</td>
                  <td className="py-2 px-3.5 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemoveContract(type)}
                      className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <AppIcon className="ri-delete-bin-line size-4" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 pt-2">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={requestInAdvance}
            onChange={(e) => setRequestInAdvance(e.target.checked)}
            className="accent-primary rounded size-4"
          />
          <span>{$ui("Request In Advance")}</span>
        </label>
        <div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={requireAttachment}
              onChange={(e) => setRequireAttachment(e.target.checked)}
              className="accent-primary rounded size-4"
            />
            <span>{$ui("Require Attachment")}</span>
          </label>
        </div>
      </div>
    </div>
  );
};
