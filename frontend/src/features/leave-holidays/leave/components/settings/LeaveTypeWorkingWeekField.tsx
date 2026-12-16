import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import React from "react";
import {
  CUSTOM_WORKING_WEEK,
  WEEK_DISPLAY_ORDER,
  WORKING_WEEK_PRESETS,
  matchWorkingWeekPreset,
  nextDayWeight,
  resolveWorkingWeek,
  workingDaysPerWeek,
} from "../../utils/leaveWorkingWeek";
import { FormRow, FormSelect } from "./LeaveTypeFormControls";

interface LeaveTypeWorkingWeekFieldProps {
  value?: number[];
  disabled?: boolean;
  onChange: (week: number[]) => void;
}

const WEIGHT_STYLES: Record<string, { label: string; className: string }> = {
  "1": { label: "Full day", className: "border-[#2F80C8] bg-[#2F80C8] text-white" },
  "0.5": { label: "Half day", className: "border-[#2F80C8] bg-[#eaf3fb] text-[#2F80C8]" },
  "0": { label: "Off", className: "border-slate-200 bg-white text-slate-400 dark:border-border dark:bg-background" },
};

const PRESET_OPTIONS = [
  ...WORKING_WEEK_PRESETS.map(({ value, label }) => ({ value, label })),
  { value: CUSTOM_WORKING_WEEK, label: "Custom" },
];

export const LeaveTypeWorkingWeekField: React.FC<LeaveTypeWorkingWeekFieldProps> = ({ value, disabled, onChange }) => {
  const $ui = useAppUiText();
  const week = resolveWorkingWeek(value);
  const preset = matchWorkingWeekPreset(week);

  const choosePreset = (next: string) => {
    const match = WORKING_WEEK_PRESETS.find((item) => item.value === next);
    if (match) onChange([...match.week]);
  };

  const toggleDay = (index: number) => {
    const next = [...week];
    next[index] = nextDayWeight(next[index]);
    if (next.some((day) => day > 0)) onChange(next);
  };

  return (
    <FormRow label="Working Week" htmlFor="leave-type-working-week" alignTop>
      <div className="space-y-2">
        <FormSelect
          id="leave-type-working-week"
          disabled={disabled}
          value={preset}
          onChange={choosePreset}
          className="max-w-[260px]"
          options={PRESET_OPTIONS}
        />
        <div className="flex flex-wrap gap-1.5">
          {WEEK_DISPLAY_ORDER.map((day) => {
            const style = WEIGHT_STYLES[String(week[day.index])];
            const stateLabel = $ui(style.label);
            return (
              <button
                key={day.index}
                type="button"
                disabled={disabled}
                onClick={() => toggleDay(day.index)}
                aria-label={`${$ui(day.long)}: ${stateLabel}`}
                title={`${$ui(day.long)}: ${stateLabel}`}
                className={cn(
                  "w-[68px] rounded-md border py-1.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  style.className
                )}
              >
                <span className="block text-[13px] font-medium">{$ui(day.short)}</span>
                <span className="block text-[11px] opacity-90">{stateLabel}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-slate-500">
          {$ui("{{days}} working days a week. Click a day to switch between full day, half day and off.", {
            days: workingDaysPerWeek(week),
          })}
        </p>
      </div>
    </FormRow>
  );
};
