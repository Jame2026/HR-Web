import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import { TimeSegmentInput } from "@/components/common/TimeSegmentInput";
import type { LeaveFormData } from "../../types";

export function AnnualLeavePeriodFields({ formData, setFormData }: Readonly<{ formData: LeaveFormData; setFormData: Dispatch<SetStateAction<LeaveFormData>> }>) {
  const $ui = useAppUiText();
  if (formData.leave_type !== "annual") return null;
  const period = formData.annual_period || "";
  return (
    <div className="flex flex-wrap items-end gap-3 text-xs">
      <label className="flex flex-col gap-1">{$ui("Leave period")}<select required value={period} onChange={event => {
        const next = event.target.value as "daily" | "half";
        setFormData(previous => ({
          ...previous,
          annual_period: next,
          // Default a half shift to the morning half of a standard day; the user can change it.
          ...(next === "half" ? { annual_start_time: previous.annual_start_time || "08:00 AM", annual_end_time: previous.annual_end_time || "12:00 PM" } : {}),
        }));
      }} className={`rounded border border-input bg-white px-3 py-2 ${period ? "text-foreground" : "text-muted-foreground"}`}>
          <option value="" disabled>{$ui("Select leave period")}</option>
          <option value="daily">{$ui("Daily")}</option><option value="half">{$ui("Half shift")}</option>
        </select>
      </label>
      {period === "half" && <>
        <label className="flex flex-col gap-1">{$ui("From Time")}<span className="text-rose-500">*</span>
          <TimeSegmentInput value={formData.annual_start_time || "08:00 AM"} onChange={value => setFormData(previous => ({ ...previous, annual_start_time: value }))} />
        </label>
        <label className="flex flex-col gap-1">{$ui("To Time")}<span className="text-rose-500">*</span>
          <TimeSegmentInput value={formData.annual_end_time || "12:00 PM"} onChange={value => setFormData(previous => ({ ...previous, annual_end_time: value }))} />
        </label>
      </>}
    </div>
  );
}
