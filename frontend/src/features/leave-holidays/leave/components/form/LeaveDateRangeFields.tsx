import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData } from "../../types";
import { AnnualLeavePeriodFields } from "./AnnualLeavePeriodFields";

interface LeaveDateRangeFieldsProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
}

export function LeaveDateRangeFields({
  formData,
  setFormData,
}: LeaveDateRangeFieldsProps) {
  const $ui = useAppUiText();
  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newStart = e.target.value;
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
      {/* Row 2: From Date */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("From Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="w-full max-w-md relative">
          <input
            type="date"
            required
            value={formData.start_date}
            onChange={handleStartDateChange}
            className="w-full py-1.5 px-3 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer"
          />
        </div>
      </div>

      {/* Row 3: To Date */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("To Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="w-full max-w-md relative">
          <input
            type="date"
            required
            value={formData.end_date}
            onChange={(e) => setFormData((prev) => ({ ...prev, end_date: e.target.value }))}
            className="w-full py-1.5 px-3 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-6">
        <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />
        <AnnualLeavePeriodFields formData={formData} setFormData={setFormData} />
      </div>

      {/* Row 4: Reason */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0 sm:pt-2">{$ui("Reason")}<span className="text-rose-500">*</span>
        </label>
        <div className="w-full max-w-md">
          <textarea
            rows={3}
            required
            value={formData.reason}
            onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
            placeholder={$ui("Reason")}
            className="w-full py-2 px-3 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y"
          />
        </div>
      </div>

      {/* Row 5: Remark */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0 sm:pt-2">{$ui("Remark")}</label>
        <div className="w-full max-w-md">
          <textarea
            rows={3}
            maxLength={500}
            value={formData.remark || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, remark: e.target.value }))}
            placeholder={$ui("Remark")}
            className="w-full py-2 px-3 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y"
          />
        </div>
      </div>
    </>
  );
}
