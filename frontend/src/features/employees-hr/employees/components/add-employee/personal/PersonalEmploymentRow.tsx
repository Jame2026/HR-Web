import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { EmployeeEmploymentHistoryItem } from "../../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface PersonalEmploymentRowProps {
  emp: EmployeeEmploymentHistoryItem;
  idx: number;
  onUpdate: (idx: number, updated: EmployeeEmploymentHistoryItem) => void;
  onRemove: (idx: number) => void;
}

export const PersonalEmploymentRow = memo(function PersonalEmploymentRow({
  emp,
  idx,
  onUpdate,
  onRemove,
}: PersonalEmploymentRowProps) {
  const $ui = useAppUiText();
  return (
    <HistoryEntry title={$ui("Employment")} index={idx} onRemove={() => onRemove(idx)}>
      <HistoryField label={$ui("Company Name")}>
        <input
          type="text"
          value={emp.company_name}
          onChange={(e) => onUpdate(idx, { ...emp, company_name: e.target.value })}
          placeholder={$ui("Company Name")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Start Date")}>
        <DatePickerDMY
          value={emp.start_date}
          onChange={(iso) => onUpdate(idx, { ...emp, start_date: iso })}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("End Date")}>
        <DatePickerDMY
          value={emp.end_date}
          onChange={(iso) => onUpdate(idx, { ...emp, end_date: iso })}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Position")}>
        <input
          type="text"
          value={emp.designation}
          onChange={(e) => onUpdate(idx, { ...emp, designation: e.target.value })}
          placeholder={$ui("Position / Role")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Supervisor Name")}>
        <input
          type="text"
          value={emp.supervisor_name}
          onChange={(e) => onUpdate(idx, { ...emp, supervisor_name: e.target.value })}
          placeholder={$ui("Supervisor Name")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Supervisor Phone Number")}>
        <input
          type="text"
          value={emp.supervisor_phone_number}
          onChange={(e) => onUpdate(idx, { ...emp, supervisor_phone_number: e.target.value })}
          placeholder="e.g. 091 234 567"
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-mono focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Remark")} wide>
        <textarea rows={2}
          value={emp.remark}
          onChange={(e) => onUpdate(idx, { ...emp, remark: e.target.value })}
          placeholder={$ui("Remark")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Rate")}>
        <input
          type="text"
          value={emp.rate}
          onChange={(e) => onUpdate(idx, { ...emp, rate: e.target.value })}
          placeholder={$ui("Rate / Salary")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Reason for Leaving")} wide>
        <textarea rows={2}
          value={emp.reason_for_leaving}
          onChange={(e) => onUpdate(idx, { ...emp, reason_for_leaving: e.target.value })}
          placeholder={$ui("Reason for leaving")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
    </HistoryEntry>
  );
});
