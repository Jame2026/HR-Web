import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { readableTextOn, safeLeaveColor, withAlpha } from "../../utils/leaveTypeStyle";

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
  color: string;
  setColor: (val: string) => void;
  shortCode: string;
  setShortCode: (val: string) => void;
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
  color,
  setColor,
  shortCode,
  setShortCode,
}) => {
  const $ui = useAppUiText();
  const controlClassName = "h-[36px] w-full rounded-[6px] border border-slate-200 bg-white text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";
  const previewColor = safeLeaveColor(color);
  const previewCode = (shortCode || code || "LV").toUpperCase();

  return (
    <LeaveFormSection title="Leave Type Info">
      <div className="space-y-[14px]">
        <FieldRow label="Period Type" required>
          <div
            role="radiogroup"
            aria-label={$ui("Period Type")}
            className="flex w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-border dark:bg-slate-800"
          >
            {(["daily", "hourly"] as const).map((value) => {
              const selected = periodType === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPeriodType(value)}
                  className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-white text-[#0284c7] shadow-sm dark:bg-slate-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {$ui(value === "daily" ? "Daily" : "Hourly")}
                </button>
              );
            })}
          </div>
        </FieldRow>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <p className="mt-1 text-[11px] text-muted-foreground">{$ui("Used in reports and records")}</p>
          </FieldRow>

          <FieldRow label="Short Code" htmlFor="leave-type-short-code">
            <input
              id="leave-type-short-code"
              name="short_code"
              type="text"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={10}
              placeholder={$ui("e.g. AL, SL")}
              value={shortCode}
              onChange={(e) => setShortCode(e.target.value.toUpperCase())}
              className={`${controlClassName} font-mono uppercase`}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">{$ui("Shown on badges")}</p>
          </FieldRow>
        </div>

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

        <FieldRow label="Badge Colour" htmlFor="leave-type-color">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="leave-type-color"
              name="color"
              type="color"
              aria-label={$ui("Badge Colour")}
              value={previewColor}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              className="h-[36px] w-12 cursor-pointer rounded-[6px] border border-slate-200 bg-white p-0.5 shadow-xs dark:border-border dark:bg-background"
            />
            <input
              type="text"
              aria-label={$ui("Badge Colour")}
              value={color}
              maxLength={7}
              placeholder="#3B82F6"
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              className={`${controlClassName} w-[110px] font-mono uppercase`}
            />
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: previewColor, color: readableTextOn(previewColor) }}
              >
                <i className="ri-calendar-event-line text-[11px]" aria-hidden="true" />
                <span>{previewCode}</span>
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px]"
                style={{ backgroundColor: withAlpha(previewColor, 0.1), borderColor: previewColor, color: previewColor }}
              >
                {$ui("On leave")}
              </span>
            </span>
          </div>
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
