import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ExitFormState } from "../../types";
import type { ExitOptionItem } from "../../hooks/useExitFormOptions";
import type { NoticePeriodValidation } from "../../utils/noticePeriodUtils";
import { ExitNoticePeriodNotice } from "./ExitNoticePeriodNotice";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface ExitInfoSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
  exitTypes?: ExitOptionItem[];
  reasonTypes?: ExitOptionItem[];
  noticeValidation?: NoticePeriodValidation;
  onApplyMinDate?: (dateStr: string) => void;
}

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
    <div className="space-y-4 pt-2">
      <div className="text-xs font-black tracking-wider text-sky-600 uppercase border-b border-border pb-1.5">{$ui("Exit Info")}</div>

      {/* Exit Type */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-center">
        <label className="text-xs font-bold text-foreground">{$ui("Exit Type")}<span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-3 relative">
          <select
            required
            value={form.exit_type}
            onChange={(e) => onChange("exit_type", e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none pr-8"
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
      </div>

      {/* Effective Date & Labor Notice Policy */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-start">
        <label className="text-xs font-bold text-foreground md:pt-2.5">{$ui("Effective Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-3 space-y-2">
          <DatePickerDMY
            required
            value={form.last_working_day}
            onChange={(iso) => onChange("last_working_day", iso)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />

          {noticeValidation && (
            <ExitNoticePeriodNotice
              validation={noticeValidation}
              onApplyMinDate={onApplyMinDate}
            />
          )}
        </div>
      </div>

      {/* Reason Type */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-center">
        <label className="text-xs font-bold text-foreground">{$ui("Reason Type")}</label>
        <div className="md:col-span-3 relative">
          <select
            value={form.reason_type}
            onChange={(e) => onChange("reason_type", e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none pr-8"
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
      </div>

      {/* Reason */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-start">
        <label className="text-xs font-bold text-foreground md:pt-2.5">{$ui("Reason")}<span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-3">
          <textarea
            required
            rows={4}
            value={form.reason_description}
            onChange={(e) => onChange("reason_description", e.target.value)}
            placeholder={$ui("Reason")}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
          />
        </div>
      </div>

      {/* Black List Checkbox */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-center">
        <div className="hidden md:block" />
        <div className="md:col-span-3 flex items-center gap-2">
          <input
            type="checkbox"
            id="exit-blacklist-checkbox"
            checked={form.is_blacklisted}
            onChange={(e) => onChange("is_blacklisted", e.target.checked)}
            className="w-4 h-4 text-rose-600 rounded border-input focus:ring-rose-500 cursor-pointer"
          />
          <label htmlFor="exit-blacklist-checkbox" className="text-xs font-bold text-foreground cursor-pointer select-none">{$ui("Black List")}</label>
          {form.is_blacklisted && (
            <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 animate-in fade-in">{$ui("Flagged for no re-hire")}</span>
          )}
        </div>
      </div>

      {/* Remark */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-start">
        <label className="text-xs font-bold text-foreground md:pt-2.5">{$ui("Remark")}</label>
        <div className="md:col-span-3">
          <textarea
            rows={3}
            value={form.remark}
            onChange={(e) => onChange("remark", e.target.value)}
            placeholder={$ui("Remark")}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
          />
        </div>
      </div>
    </div>
  );
});
