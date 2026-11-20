import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface LeaveTypeInfoSectionProps {
  periodType: "daily" | "hourly";
  setPeriodType: (val: "daily" | "hourly") => void;
  code: string;
  setCode: (val: string) => void;
  name: string;
  setName: (val: string) => void;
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
  rate,
  setRate,
  allowCompensatory,
  setAllowCompensatory,
  isUnpaid,
  setIsUnpaid,
}) => {
  const $ui = useAppUiText();
  const controlClassName = "h-[36px] w-full rounded-[6px] border border-slate-200 bg-white text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

  return (
    <LeaveFormSection title="Leave Type Info">
      <div className="space-y-[14px]">
        <FieldRow label="Period Type" required>
          <div
            role="radiogroup"
            aria-label={$ui("Period Type")}
            className="flex min-h-9 flex-wrap items-center gap-x-6 gap-y-2"
          >
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
              <input
                type="radio"
                name="period_type"
                value="daily"
                checked={periodType === "daily"}
                onChange={() => setPeriodType("daily")}
                className="size-4 accent-[#0284c7]"
              />
              <span>{$ui("Daily")}</span>
            </label>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
              <input
                type="radio"
                name="period_type"
                value="hourly"
                checked={periodType === "hourly"}
                onChange={() => setPeriodType("hourly")}
                className="size-4 accent-[#0284c7]"
              />
              <span>{$ui("Hourly")}</span>
            </label>
          </div>
        </FieldRow>

        <FieldRow label="Leave Type Code" htmlFor="leave-type-code" required>
          <input
            id="leave-type-code"
            name="code"
            type="text"
            required
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={$ui("e.g. AL, SL, CL")}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className={`${controlClassName} font-mono uppercase`}
          />
        </FieldRow>

        <FieldRow label="Leave Type Name" htmlFor="leave-type-name" required>
          <input
            id="leave-type-name"
            name="name"
            type="text"
            required
            placeholder={$ui("e.g. Annual Leave, Compensatory Leave")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={controlClassName}
          />
        </FieldRow>

        <FieldRow label="Rate" htmlFor="leave-type-rate" required>
          <input
            id="leave-type-rate"
            name="rate"
            type="number"
            required
            step="0.1"
            min="0"
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
            className={controlClassName}
          />
        </FieldRow>

        <div className="flex gap-[6px]">
          <div className="hidden sm:block sm:w-52 sm:shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-2">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
              <input
                type="checkbox"
                name="allow_compensatory"
                checked={allowCompensatory}
                onChange={(e) => setAllowCompensatory(e.target.checked)}
                className="size-4 rounded accent-[#0284c7]"
              />
              <span>{$ui("Allow compensatory leave")}</span>
            </label>
            <div>
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
                <input
                  type="checkbox"
                  name="is_unpaid"
                  checked={isUnpaid}
                  onChange={(e) => setIsUnpaid(e.target.checked)}
                  className="size-4 rounded accent-[#0284c7]"
                />
                <span>{$ui("Unpaid Leave")}</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </LeaveFormSection>
  );
};
