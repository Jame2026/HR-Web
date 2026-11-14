import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { NewJobFormState } from "../../types";

interface JobModalSalaryAndMetaFieldsProps {
  form: NewJobFormState;
  setForm: React.Dispatch<React.SetStateAction<NewJobFormState>>;
}

export const JobModalSalaryAndMetaFields = memo(function JobModalSalaryAndMetaFields({
  form,
  setForm,
}: JobModalSalaryAndMetaFieldsProps) {
  const $ui = useAppUiText();
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Min Salary ($)")}</label>
          <input
            type="number"
            value={form.salary_min}
            onChange={(e) => setForm((prev) => ({ ...prev, salary_min: e.target.value }))}
            placeholder="e.g. 50000"
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Max Salary ($)")}</label>
          <input
            type="number"
            value={form.salary_max}
            onChange={(e) => setForm((prev) => ({ ...prev, salary_max: e.target.value }))}
            placeholder="e.g. 80000"
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Employment Type")}</label>
          <select
            value={form.type}
            onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="full-time">{$ui("Full-time")}</option>
            <option value="part-time">{$ui("Part-time")}</option>
            <option value="contract">{$ui("Contract")}</option>
            <option value="internship">{$ui("Internship")}</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Application Deadline")}</label>
          <input
            type="date"
            value={form.closing_date}
            onChange={(e) => setForm((prev) => ({ ...prev, closing_date: e.target.value }))}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
          />
        </div>
      </div>
    </>
  );
});
