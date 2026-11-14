import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeFormState } from "../../../types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface TermsScheduleFieldsProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const TermsScheduleFields = memo(function TermsScheduleFields({
  form,
  onChange,
}: TermsScheduleFieldsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Working Hour */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Working Hour")}</label>
        <input
          type="text"
          value={form.working_hour}
          onChange={(e) => onChange("working_hour", e.target.value)}
          placeholder={$ui("e.g. 8:00 AM - 5:00 PM (44 hrs/wk)")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* Total Working Day */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Total Working Day")}</label>
        <input
          type="text"
          value={form.total_working_days}
          onChange={(e) => onChange("total_working_days", e.target.value)}
          placeholder={$ui("e.g. 5.5 Days/Week (Mon - Sat Noon)")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {/* Full Time / Part Time */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Full Time / Part Time")}</label>
        <select
          value={form.employment_type}
          onChange={(e) => onChange("employment_type", e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="Full Time">{$ui("Full Time")}</option>
          <option value="Part Time">{$ui("Part Time")}</option>
          <option value="Contract">{$ui("Contract")}</option>
          <option value="Internship">{$ui("Internship")}</option>
        </select>
      </div>

      {/* Start Date / Joining Date */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Start Date / Joining Date")}<span className="text-rose-500">*</span>
        </label>
        <DatePickerDMY
          required
          value={form.start_date || form.join_date}
          onChange={(val) => {
            onChange("start_date", val);
            onChange("join_date", val);
            if (!form.contract_effective_date) {
              onChange("contract_effective_date", val);
            }
          }}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-input text-xs font-bold text-foreground focus:outline-none focus:border-primary"
        />
      </div>
    </div>
  );
});
