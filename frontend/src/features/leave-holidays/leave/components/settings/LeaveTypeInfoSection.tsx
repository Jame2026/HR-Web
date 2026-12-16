import React from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import {
  DEFAULT_LEAVE_COLOR,
  safeLeaveColor,
} from "../../utils/leaveTypeStyle";
import {
  CheckboxField,
  FORM_INPUT_CLASS,
  FormRow,
  LeaveTypeSectionCard,
  RadioGroupField,
} from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

const COLOR_PRESETS = ["#10B981", "#3B82F6", "#F43F5E", "#F59E0B", "#14B8A6", "#8B5CF6"];

interface LeaveTypeInfoSectionProps {
  periodType: "daily" | "hourly";
  setPeriodType: (val: "daily" | "hourly") => void;
  code: string;
  setCode: (val: string) => void;
  name: string;
  setName: (val: string) => void;
  color: string;
  setColor: (val: string) => void;
  shortCode: string;
  setShortCode: (val: string) => void;
  rate: number;
  setRate: (val: number) => void;
  allowCompensatory: boolean;
  setAllowCompensatory: (val: boolean) => void;
  isUnpaid: boolean;
  setIsUnpaid: (val: boolean) => void;
}

export const LeaveTypeInfoSection: React.FC<LeaveTypeInfoSectionProps> = ({
  periodType,
  setPeriodType,
  code,
  setCode,
  name,
  setName,
  color,
  setColor,
  shortCode,
  setShortCode,
  rate,
  setRate,
  allowCompensatory,
  setAllowCompensatory,
  isUnpaid,
  setIsUnpaid,
}) => {
  const $ui = useAppUiText();
  const resolvedColor = safeLeaveColor(color || DEFAULT_LEAVE_COLOR);

  return (
    <LeaveTypeSectionCard id="section-general" title="LEAVE TYPE INFO">
      <div className="space-y-4">
        <RadioGroupField
          label="Period Type"
          required
          name="leave-type-period-type"
          value={periodType}
          onChange={setPeriodType}
          options={[
            { value: "daily", label: "Daily" },
            { value: "hourly", label: "Hourly" },
          ]}
        />

        <FormRow label="Leave Type Code" required htmlFor="leave-type-code">
          <input
            id="leave-type-code"
            name="code"
            type="text"
            required
            placeholder={$ui("e.g. AL")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={`${FORM_INPUT_CLASS} uppercase`}
          />
        </FormRow>

        <FormRow label="Leave Type Name" required htmlFor="leave-type-name">
          <input
            id="leave-type-name"
            name="name"
            type="text"
            required
            placeholder={$ui("e.g. Annual Leave")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </FormRow>

        <FormRow label="Deduction Rate" required htmlFor="leave-type-rate">
          <LeaveTypeNumberInput
            id="leave-type-rate"
            name="rate"
            min="0"
            required
            value={rate}
            onCommit={(raw) => setRate(Number.parseFloat(raw) || 0)}
            className={FORM_INPUT_CLASS}
          />
        </FormRow>

        <FormRow label="Short Code" htmlFor="leave-type-short-code">
          <input
            id="leave-type-short-code"
            name="short_code"
            type="text"
            maxLength={10}
            placeholder={$ui("e.g. AL")}
            value={shortCode}
            onChange={(e) => setShortCode(e.target.value.toUpperCase())}
            className={`${FORM_INPUT_CLASS} uppercase`}
          />
        </FormRow>

        <FormRow label="Badge Colour" htmlFor="leave-type-color" alignTop>
          <div className="flex min-h-9 items-center gap-2">
            <input
              id="leave-type-color"
              type="color"
              value={resolvedColor}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              aria-label={$ui("Badge Colour")}
              className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setColor(preset)}
                  aria-label={preset}
                  className={`size-5 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                    resolvedColor === preset ? "border-slate-700 ring-2 ring-[#2F80C8]/30" : "border-white"
                  }`}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
          </div>
        </FormRow>

        <CheckboxField
          id="leave-type-compensatory"
          label="Can be earned as compensatory leave"
          checked={allowCompensatory}
          onChange={setAllowCompensatory}
        />

        <CheckboxField
          id="leave-type-unpaid"
          label="Unpaid leave"
          checked={isUnpaid}
          onChange={setIsUnpaid}
        />
      </div>
    </LeaveTypeSectionCard>
  );
};
