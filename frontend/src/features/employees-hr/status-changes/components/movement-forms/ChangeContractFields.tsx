import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { CONTRACT_TYPES } from "../../constants";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface Props {
  contractType: string;
  onContractTypeChange: (val: string) => void;
  contractStartDate: string;
  onContractStartDateChange: (val: string) => void;
  contractEndDate: string;
  onContractEndDateChange: (val: string) => void;
}

export const ChangeContractFields: React.FC<Props> = ({
  contractType,
  onContractTypeChange,
  contractStartDate,
  onContractStartDateChange,
  contractEndDate,
  onContractEndDateChange,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("New Contract Type")}</label>
        <select
          value={contractType}
          onChange={(e) => onContractTypeChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        >
          {CONTRACT_TYPES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Contract Start Date")}</label>
        <DatePickerDMY
          value={contractStartDate}
          onChange={onContractStartDateChange}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Contract End Date (if FDC)")}</label>
        <DatePickerDMY
          value={contractEndDate}
          onChange={onContractEndDateChange}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
    </div>
  );
};
