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
  return (
    <HistoryEntry title="Employment" index={idx} onRemove={() => onRemove(idx)}>
      <HistoryField label="Company Name">
        <input
          type="text"
          value={emp.company_name}
          onChange={(e) => onUpdate(idx, { ...emp, company_name: e.target.value })}
          placeholder="Company Name"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Start Date">
        <DatePickerDMY
          value={emp.start_date}
          onChange={(iso) => onUpdate(idx, { ...emp, start_date: iso })}
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="End Date">
        <DatePickerDMY
          value={emp.end_date}
          onChange={(iso) => onUpdate(idx, { ...emp, end_date: iso })}
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Position">
        <input
          type="text"
          value={emp.designation}
          onChange={(e) => onUpdate(idx, { ...emp, designation: e.target.value })}
          placeholder="Position / Role"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Supervisor Name">
        <input
          type="text"
          value={emp.supervisor_name}
          onChange={(e) => onUpdate(idx, { ...emp, supervisor_name: e.target.value })}
          placeholder="Supervisor Name"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Supervisor Phone Number">
        <input
          type="text"
          value={emp.supervisor_phone_number}
          onChange={(e) => onUpdate(idx, { ...emp, supervisor_phone_number: e.target.value })}
          placeholder="e.g. 091 234 567"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Remark" wide>
        <textarea rows={2}
          value={emp.remark}
          onChange={(e) => onUpdate(idx, { ...emp, remark: e.target.value })}
          placeholder="Remark"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Rate">
        <input
          type="text"
          value={emp.rate}
          onChange={(e) => onUpdate(idx, { ...emp, rate: e.target.value })}
          placeholder="Rate / Salary"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
      <HistoryField label="Reason for Leaving" wide>
        <textarea rows={2}
          value={emp.reason_for_leaving}
          onChange={(e) => onUpdate(idx, { ...emp, reason_for_leaving: e.target.value })}
          placeholder="Reason for leaving"
          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#253C7D]"
        />
      </HistoryField>
    </HistoryEntry>
  );
});
