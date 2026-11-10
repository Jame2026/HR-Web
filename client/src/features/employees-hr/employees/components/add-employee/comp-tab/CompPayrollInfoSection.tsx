import { memo } from "react";
import type { EmployeeFormState } from "../../../types";
import { PAYROLL_STRUCTURES } from "../../../constants";

interface CompPayrollInfoSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const CompPayrollInfoSection = memo(function CompPayrollInfoSection({
  form,
  onChange,
}: CompPayrollInfoSectionProps) {
  return (
    <div className="space-y-4 pt-1">
      <h3 className="text-xs font-bold text-[#253C7D] uppercase tracking-wider">
        PAYROLL INFO
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-start gap-y-3 gap-x-6">
        <label className="text-xs font-semibold text-slate-700 sm:text-right pt-2">
          Payroll Structure
        </label>
        <div className="space-y-3 max-w-xl">
          <select
            value={form.payroll_structure || ""}
            onChange={(e) => onChange("payroll_structure", e.target.value)}
            className="w-full px-3.5 py-2 rounded-md bg-white border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-[#253C7D] focus:ring-1 focus:ring-[#253C7D] transition-all cursor-pointer"
          >
            <option value="">Select</option>
            {PAYROLL_STRUCTURES.map((ps) => (
              <option key={ps} value={ps}>
                {ps}
              </option>
            ))}
          </select>

          <div className="space-y-4 pt-1">
            {/* 1. Apply Day In Month */}
            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(form.apply_day_in_month)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange("apply_day_in_month", checked);
                    if (checked && !form.day_in_month_mode) {
                      onChange("day_in_month_mode", "manual");
                    }
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
                />
                <span className="font-medium">Apply Day In Month</span>
              </label>

              {Boolean(form.apply_day_in_month) && (
                <div className="pl-6 space-y-2.5 animate-fadeIn">
                  <div className="flex items-center gap-5 text-xs text-slate-700">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="day_in_month_mode"
                        value="actual"
                        checked={form.day_in_month_mode === "actual"}
                        onChange={() => onChange("day_in_month_mode", "actual")}
                        className="w-4 h-4 text-[#253C7D] border-slate-300 focus:ring-[#253C7D] cursor-pointer"
                      />
                      <span>Actual</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="day_in_month_mode"
                        value="actual_schedule"
                        checked={form.day_in_month_mode === "actual_schedule"}
                        onChange={() => onChange("day_in_month_mode", "actual_schedule")}
                        className="w-4 h-4 text-[#253C7D] border-slate-300 focus:ring-[#253C7D] cursor-pointer"
                      />
                      <span>Actual Schedule</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="day_in_month_mode"
                        value="manual"
                        checked={(form.day_in_month_mode || "manual") === "manual"}
                        onChange={() => onChange("day_in_month_mode", "manual")}
                        className="w-4 h-4 text-[#253C7D] border-slate-300 focus:ring-[#253C7D] cursor-pointer"
                      />
                      <span>Manual</span>
                    </label>
                  </div>

                  <div className="flex items-center border border-slate-300 rounded-md overflow-hidden bg-white w-full max-w-md focus-within:border-[#253C7D] focus-within:ring-1 focus-within:ring-[#253C7D] transition-all">
                    <input
                      type="text"
                      placeholder="Day"
                      value={form.day_in_month_value || ""}
                      onChange={(e) => onChange("day_in_month_value", e.target.value)}
                      disabled={form.day_in_month_mode === "actual" || form.day_in_month_mode === "actual_schedule"}
                      className="flex-1 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                    />
                    <span className="px-3.5 py-2 bg-white border-l border-slate-300 text-xs text-slate-600 font-normal select-none min-w-[54px] text-center">
                      Day
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Apply Working Hours Per Day */}
            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(form.apply_working_hours_per_day)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange("apply_working_hours_per_day", checked);
                    if (checked) {
                      if (!form.working_hours_per_day_mode) onChange("working_hours_per_day_mode", "manual");
                      if (!form.working_hours_per_day_value) onChange("working_hours_per_day_value", "8");
                    }
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
                />
                <span className="font-medium">Apply Working Hours Per Day</span>
              </label>

              {Boolean(form.apply_working_hours_per_day) && (
                <div className="pl-6 space-y-2.5 animate-fadeIn">
                  <div className="flex items-center gap-5 text-xs text-slate-700">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="working_hours_per_day_mode"
                        value="actual_schedule"
                        checked={form.working_hours_per_day_mode === "actual_schedule"}
                        onChange={() => onChange("working_hours_per_day_mode", "actual_schedule")}
                        className="w-4 h-4 text-[#253C7D] border-slate-300 focus:ring-[#253C7D] cursor-pointer"
                      />
                      <span>Actual Schedule</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="working_hours_per_day_mode"
                        value="manual"
                        checked={(form.working_hours_per_day_mode || "manual") === "manual"}
                        onChange={() => onChange("working_hours_per_day_mode", "manual")}
                        className="w-4 h-4 text-[#253C7D] border-slate-300 focus:ring-[#253C7D] cursor-pointer"
                      />
                      <span>Manual</span>
                    </label>
                  </div>

                  <div className="flex items-center border border-slate-300 rounded-md overflow-hidden bg-white w-full max-w-md focus-within:border-[#253C7D] focus-within:ring-1 focus-within:ring-[#253C7D] transition-all">
                    <input
                      type="text"
                      placeholder="8"
                      value={form.working_hours_per_day_value ?? "8"}
                      onChange={(e) => onChange("working_hours_per_day_value", e.target.value)}
                      disabled={form.working_hours_per_day_mode === "actual_schedule"}
                      className="flex-1 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                    />
                    <span className="px-3.5 py-2 bg-white border-l border-slate-300 text-xs text-slate-600 font-normal select-none min-w-[54px] text-center">
                      Hours
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
