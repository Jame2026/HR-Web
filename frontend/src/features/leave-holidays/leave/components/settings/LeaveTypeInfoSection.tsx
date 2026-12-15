import React from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import {
  DEFAULT_LEAVE_COLOR,
  safeLeaveColor,
} from "../../utils/leaveTypeStyle";

const COLOR_PRESETS = ["#10B981", "#3B82F6", "#F43F5E", "#F59E0B", "#14B8A6", "#8B5CF6"];
import {
  FORM_INPUT_CLASS,
  FORM_SELECT_CLASS,
  FormFieldBlock,
  LeaveTypeSectionCard,
  SegmentedToggle,
  ToggleField,
} from "./LeaveTypeFormControls";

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
  eligibleFor: "both" | "male" | "female";
  setEligibleFor: (val: "both" | "male" | "female") => void;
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
  eligibleFor,
  setEligibleFor,
}) => {
  const $ui = useAppUiText();
  const resolvedColor = safeLeaveColor(color || DEFAULT_LEAVE_COLOR);
  const eligibilityMode = eligibleFor === "both" ? "both" : "specific";

  return (
    <LeaveTypeSectionCard
      id="section-general"
      title="General"
      subtitle="Basic information and request rules"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SegmentedToggle
            label="Period Type"
            required
            value={periodType}
            onChange={setPeriodType}
            options={[
              { value: "daily", label: "Daily" },
              { value: "hourly", label: "Hourly" },
            ]}
          />

          <FormFieldBlock label="Leave Type Code" required htmlFor="leave-type-code">
            <input
              id="leave-type-code"
              name="code"
              type="text"
              required
              placeholder="e.g. AL"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${FORM_INPUT_CLASS} uppercase`}
            />
          </FormFieldBlock>

          <FormFieldBlock label="Leave Type Name" required htmlFor="leave-type-name">
            <input
              id="leave-type-name"
              name="name"
              type="text"
              required
              placeholder="e.g. Annual Leave"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </FormFieldBlock>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormFieldBlock label="Rate" required htmlFor="leave-type-rate">
            <input
              id="leave-type-rate"
              name="rate"
              type="number"
              step="0.01"
              min="0"
              required
              value={rate}
              onChange={(e) => setRate(Number.parseFloat(e.target.value) || 0)}
              className={FORM_INPUT_CLASS}
            />
          </FormFieldBlock>

          <ToggleField
            id="leave-type-compensatory"
            label="Allow Compensatory Leave"
            checked={allowCompensatory}
            onChange={setAllowCompensatory}
          />

          <ToggleField
            id="leave-type-unpaid"
            label="Unpaid Leave"
            checked={isUnpaid}
            onChange={setIsUnpaid}
          />

          <FormFieldBlock label="Condition" htmlFor="leave-type-gender-condition">
            <select
              id="leave-type-gender-condition"
              value={eligibleFor}
              onChange={(e) => setEligibleFor(e.target.value as "both" | "male" | "female")}
              className={FORM_SELECT_CLASS}
            >
              <option value="both">{$ui("— Select (All Employees) —")}</option>
              <option value="male">{$ui("Male Only")}</option>
              <option value="female">{$ui("Female Only")}</option>
            </select>
          </FormFieldBlock>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SegmentedToggle
            label="Eligible For"
            value={eligibilityMode}
            onChange={(next) => setEligibleFor(next === "both" ? "both" : eligibleFor === "both" ? "female" : eligibleFor)}
            options={[
              { value: "both", label: "Both" },
              { value: "specific", label: "Specific" },
            ]}
          />

          <FormFieldBlock label="Short Code" htmlFor="leave-type-short-code">
            <input
              id="leave-type-short-code"
              name="short_code"
              type="text"
              maxLength={10}
              placeholder="e.g. AL"
              value={shortCode}
              onChange={(e) => setShortCode(e.target.value.toUpperCase())}
              className={`${FORM_INPUT_CLASS} uppercase`}
            />
          </FormFieldBlock>

          <FormFieldBlock label="Badge Colour" htmlFor="leave-type-color">
            <div className="flex h-9 items-center gap-2">
              <input
                id="leave-type-color"
                type="color"
                value={resolvedColor}
                onChange={(e) => setColor(e.target.value.toUpperCase())}
                aria-label={$ui("Badge Colour")}
                className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5 dark:border-border dark:bg-background"
              />
              <div className="flex flex-wrap items-center gap-1">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setColor(preset)}
                    aria-label={preset}
                    className={`size-5 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                      resolvedColor === preset ? "border-foreground ring-2 ring-[#1D64F2]/40" : "border-white/70"
                    }`}
                    style={{ backgroundColor: preset }}
                  />
                ))}
              </div>
            </div>
          </FormFieldBlock>
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
