import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData } from "../../types";
import { AnnualLeaveScheduleDetails, AnnualLeaveScheduleHeader } from "./AnnualLeaveScheduleFields";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { findLeaveOption, leaveOptionEndDate, type LeaveOption } from "../../utils/leaveOptions";
import { LeaveInfoRow } from "../detail/LeaveInfoRow";

interface LeaveDateRangeFieldsProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  /** Computed day count shown read-only as "Leave Period" on full-day annual leave. */
  requestedDays?: number;
  /** Short leave-type code shown in the mobile deduction pill, e.g. "AL". */
  typeCode?: string;
  leaveOptions?: LeaveOption[];
}

const inputClassName =
  "h-[36px] w-full cursor-pointer rounded-[6px] border border-slate-200 bg-white px-3.5 pr-8 font-mono text-sm tracking-wider text-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";
const textareaClassName =
  "w-full max-w-md rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

export function LeaveDateRangeFields({
  formData,
  setFormData,
  requestedDays = 0,
  typeCode,
  leaveOptions = [],
}: Readonly<LeaveDateRangeFieldsProps>) {
  const $ui = useAppUiText();
  const dayLabel = requestedDays === 1 ? $ui("Day") : $ui("Days");
  const handleStartDateChange = (newStart: string) => {
    setFormData((prev) => {
      const option =
        findLeaveOption(leaveOptions, prev.category_law) ??
        (prev.leave_type === "maternity" ? leaveOptions[0] : undefined);
      let nextEnd = leaveOptionEndDate(newStart, option) ?? prev.end_date;
      if (newStart && (!nextEnd || nextEnd < newStart)) nextEnd = newStart;
      return { ...prev, start_date: newStart, end_date: nextEnd || newStart };
    });
  };

  return (
    <>
      <AnnualLeaveScheduleHeader formData={formData} setFormData={setFormData} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
        <FieldRow label={$ui("From Date")} required>
          <div className="w-full max-w-md">
            <DatePickerDMY
              required
              value={formData.start_date}
              onChange={handleStartDateChange}
              className={inputClassName}
            />
          </div>
        </FieldRow>

        <FieldRow label={$ui("To Date")} required>
          <div className="w-full max-w-md">
            <DatePickerDMY
              required
              value={formData.end_date}
              min={formData.start_date}
              onChange={(iso) => setFormData((prev) => ({
                ...prev,
                end_date: prev.start_date && iso && iso < prev.start_date ? prev.start_date : iso,
              }))}
              className={inputClassName}
            />
          </div>
        </FieldRow>
      </div>

      {/* Mobile live preview, in the same label/value style as View Leave Detail. */}
      <dl className="text-xs leading-relaxed md:hidden">
        <LeaveInfoRow label={$ui("Leave Period")}>
          {requestedDays} {dayLabel}
        </LeaveInfoRow>
        <LeaveInfoRow label={$ui("Deduction Period")}>
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>
              {requestedDays} {dayLabel}
            </span>
            {typeCode && (
              <span className="rounded-full bg-[#8d43ad] px-2.5 py-0.5 text-[10px] font-medium text-white">
                {typeCode} : - {requestedDays} {dayLabel}
              </span>
            )}
          </span>
        </LeaveInfoRow>
      </dl>

      <AnnualLeaveScheduleDetails
        formData={formData}
        setFormData={setFormData}
        requestedDays={requestedDays}
      />

      <FieldRow label={$ui("Reason")} required className="sm:items-start">
        <textarea
          rows={3}
          required
          value={formData.reason}
          onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
          placeholder={$ui("Reason")}
          className={textareaClassName}
        />
      </FieldRow>

      <FieldRow label={$ui("Remark")} className="sm:items-start">
        <textarea
          rows={3}
          maxLength={500}
          value={formData.remark || ""}
          onChange={(e) => setFormData((prev) => ({ ...prev, remark: e.target.value }))}
          placeholder={$ui("Remark")}
          className={textareaClassName}
        />
      </FieldRow>
    </>
  );
}
