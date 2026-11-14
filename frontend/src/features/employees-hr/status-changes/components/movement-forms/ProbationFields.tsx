import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface Props {
  probationMonths: number;
  onMonthsChange: (months: number) => void;
  probationEndDate: string;
  onEndDateChange: (date: string) => void;
}

export const ProbationFields: React.FC<Props> = ({
  probationMonths,
  onMonthsChange,
  probationEndDate,
  onEndDateChange,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Probation Duration (Months)")}</label>
        <select
          value={probationMonths}
          onChange={(e) => onMonthsChange(parseInt(e.target.value))}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        >
          <option value={1}>{$ui("1 Month (Fast-track)")}</option>
          <option value={2}>{$ui("2 Months")}</option>
          <option value={3}>{$ui("3 Months (Standard)")}</option>
          <option value={6}>{$ui("6 Months (Extended / Managerial)")}</option>
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Probation Review / End Date")}</label>
        <DatePickerDMY
          value={probationEndDate}
          onChange={onEndDateChange}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
    </div>
  );
};
