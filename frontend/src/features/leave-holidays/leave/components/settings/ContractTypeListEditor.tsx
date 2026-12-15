import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { AVAILABLE_CONTRACT_TYPES } from "../../hooks/useLeaveSettings";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface ContractTypeListEditorProps {
  label: string;
  pickerId: string;
  selectId: string;
  contracts: string[];
  onChange: (next: string[]) => void;
  showPicker: boolean;
  onTogglePicker: (open: boolean) => void;
}

export const ContractTypeListEditor: React.FC<ContractTypeListEditorProps> = ({
  label,
  pickerId,
  selectId,
  contracts,
  onChange,
  showPicker,
  onTogglePicker,
}) => {
  const $ui = useAppUiText();
  const [selectedContract, setSelectedContract] = useState("");

  const handleAdd = () => {
    if (!selectedContract || contracts.includes(selectedContract)) return;
    onChange([...contracts, selectedContract]);
    setSelectedContract("");
    onTogglePicker(false);
  };

  const handleRemove = (name: string) => {
    onChange(contracts.filter((item) => item !== name));
  };

  return (
    <div className="space-y-3">
      {showPicker && (
        <div id={pickerId} className="rounded-lg border border-border bg-muted/40 p-3">
          <FieldRow label="Contract Type" htmlFor={selectId}>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <select
                id={selectId}
                value={selectedContract}
                onChange={(e) => setSelectedContract(e.target.value)}
                className="h-[36px] min-w-0 flex-1 cursor-pointer rounded-[6px] border border-slate-200 bg-white text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background"
              >
                <option value="">{$ui("Select contract type...")}</option>
                {AVAILABLE_CONTRACT_TYPES.filter((c) => !contracts.includes(c)).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                onClick={handleAdd}
                disabled={!selectedContract}
                className="text-xs font-semibold"
              >
                {$ui("Add")}
              </Button>
            </div>
          </FieldRow>
        </div>
      )}

      <p className="text-sm text-muted-foreground">{$ui(label)}</p>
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
            {contracts.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-4 text-center text-muted-foreground">{$ui("No records found")}</td>
              </tr>
            ) : (
              contracts.map((type, idx) => (
                <tr key={type} className="transition-colors hover:bg-muted/40">
                  <td className="px-3.5 py-2 font-semibold text-muted-foreground">{idx + 1}</td>
                  <td className="px-3.5 py-2 font-medium text-foreground">{type}</td>
                  <td className="px-3.5 py-2 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemove(type)}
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
    </div>
  );
};
