import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ExitFormState } from "../../types";
import type { ExitOptionItem } from "../../hooks/useExitFormOptions";
import type { NoticePeriodValidation } from "../../utils/noticePeriodUtils";
import { ExitNoticePeriodNotice } from "./ExitNoticePeriodNotice";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface ExitInfoSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
  exitTypes?: ExitOptionItem[];
  reasonTypes?: ExitOptionItem[];
  noticeValidation?: NoticePeriodValidation;
  onApplyMinDate?: (dateStr: string) => void;
}

const selectClass =
  "w-full h-[36px] px-3.5 rounded-[6px] bg-white border border-slate-200 dark:border-border text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8";

const textareaClass =
  "w-full px-3.5 py-2 rounded-[6px] bg-white border border-slate-200 dark:border-border text-sm font-medium text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y";

export const ExitInfoSection = memo(function ExitInfoSection({
  form,
  onChange,
  exitTypes = [],
  reasonTypes = [],
  noticeValidation,
  onApplyMinDate,
}: ExitInfoSectionProps) {
  const $ui = useAppUiText();
  // Ensure existing selected exit_type is visible even if not in active list
  const hasSelectedExitType =
    !form.exit_type ||
    exitTypes.some((t) => t.name.toLowerCase() === form.exit_type.toLowerCase());

  // Ensure existing selected reason_type is visible even if not in active list
  const hasSelectedReasonType =
    !form.reason_type ||
    reasonTypes.some((rt) => rt.name.toLowerCase() === form.reason_type.toLowerCase());

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("Exit Info")}</h3>

      <div className="space-y-[14px]">
        <FieldRow label={$ui("Exit Type")} required>
          <div className="relative">
            <select
              required
              value={form.exit_type}
              onChange={(e) => onChange("exit_type", e.target.value)}
              className={selectClass}
            >
              <option value="">{$ui("Select Exit Type...")}</option>
              {!hasSelectedExitType && form.exit_type && (
                <option value={form.exit_type}>{form.exit_type}</option>
              )}
              {exitTypes.map((t) => (
                <option key={t.id || t.name} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
          </div>
        </FieldRow>

        <FieldRow label={$ui("Effective Date")} required>
          <div className="space-y-2">
            <DatePickerDMY
              required
              value={form.last_working_day}
              onChange={(iso) => onChange("last_working_day", iso)}
              className="w-full h-[36px] px-3.5 border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
            />

            {noticeValidation && (
              <ExitNoticePeriodNotice
                validation={noticeValidation}
                onApplyMinDate={onApplyMinDate}
              />
            )}
          </div>
        </FieldRow>

        <FieldRow label={$ui("Reason Type")}>
          <div className="relative">
            <select
              value={form.reason_type}
              onChange={(e) => onChange("reason_type", e.target.value)}
              className={selectClass}
            >
              <option value="">{$ui("Select Reason Type...")}</option>
              {!hasSelectedReasonType && form.reason_type && (
                <option value={form.reason_type}>{form.reason_type}</option>
              )}
              {reasonTypes.map((rt) => (
                <option key={rt.id || rt.name} value={rt.name}>
                  {rt.name}
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
          </div>
        </FieldRow>

        <FieldRow label={$ui("Reason")} required>
          <textarea
            required
            rows={4}
            value={form.reason_description}
            onChange={(e) => onChange("reason_description", e.target.value)}
            placeholder={$ui("Reason")}
            className={textareaClass}
          />
        </FieldRow>

        <FieldRow label={$ui("Black List")}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="exit-blacklist-checkbox"
              aria-label={$ui("Black List")}
              checked={form.is_blacklisted}
              onChange={(e) => onChange("is_blacklisted", e.target.checked)}
              className="w-4 h-4 text-rose-600 rounded border-input focus:ring-rose-500 cursor-pointer"
            />
            {form.is_blacklisted && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 animate-in fade-in">
                {$ui("Flagged for no re-hire")}
              </span>
            )}
          </div>
        </FieldRow>

        <FieldRow label={$ui("Remark")}>
          <textarea
            rows={3}
            value={form.remark}
            onChange={(e) => onChange("remark", e.target.value)}
            placeholder={$ui("Remark")}
            className={textareaClass}
          />
        </FieldRow>
      </div>
    </div>
  );
});
