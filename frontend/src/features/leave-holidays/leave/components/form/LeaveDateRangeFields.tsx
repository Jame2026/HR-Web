import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData } from "../../types";
import { AnnualLeaveScheduleDetails, AnnualLeaveScheduleHeader } from "./AnnualLeaveScheduleFields";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface LeaveDateRangeFieldsProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  /** Computed day count shown read-only as "Leave Period" on full-day annual leave. */
  requestedDays?: number;
}

const inputClassName =
  "h-[36px] w-full cursor-pointer rounded-[6px] border border-slate-200 bg-white px-3.5 pr-8 font-mono text-sm tracking-wider text-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";
const textareaClassName =
  "w-full max-w-md rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

export function LeaveDateRangeFields({
  formData,
  setFormData,
  requestedDays = 0,
}: LeaveDateRangeFieldsProps) {
  const $ui = useAppUiText();
  const handleStartDateChange = (newStart: string) => {
    setFormData((prev) => {
      let nextEnd = prev.end_date;
      if (prev.leave_type === "maternity" && newStart) {
        const d = new Date(newStart);
        d.setDate(d.getDate() + 89);
        nextEnd = d.toISOString().split("T")[0];
      }
      return { ...prev, start_date: newStart, end_date: nextEnd || newStart };
    });
  };

  return (
    <>
      <AnnualLeaveScheduleHeader formData={formData} setFormData={setFormData} />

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
            onChange={(iso) => setFormData((prev) => ({ ...prev, end_date: iso }))}
            className={inputClassName}
          />
        </div>
      </FieldRow>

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
