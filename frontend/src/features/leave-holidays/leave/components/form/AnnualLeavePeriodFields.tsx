import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import type { LeaveFormData } from "../../types";

export function AnnualLeavePeriodFields({ formData, setFormData }: { formData: LeaveFormData; setFormData: Dispatch<SetStateAction<LeaveFormData>> }) {
  const $ui = useAppUiText();
  if (formData.leave_type !== "annual") return null;
  const period = formData.annual_period || "";
  return (
    <div className="flex flex-wrap items-end gap-3 text-xs">
      <label className="flex flex-col gap-1">{$ui("Leave period")}<select required value={period} onChange={event => setFormData(previous => ({ ...previous, annual_period: event.target.value as "daily" | "hourly" | "half" }))} className={`rounded border border-input bg-white px-3 py-2 ${period ? "text-foreground" : "text-muted-foreground"}`}>
          <option value="" disabled>{$ui("Select leave period")}</option>
          <option value="daily">{$ui("Daily")}</option><option value="hourly">{$ui("Hourly")}</option><option value="half">{$ui("Half shift")}</option>
        </select>
      </label>
      {period === "hourly" && <>
        <label className="flex flex-col gap-1">{$ui("From")}<input type="time" required value={formData.annual_start_time || ""} onChange={event => setFormData(previous => ({ ...previous, annual_start_time: event.target.value }))} className="rounded border border-input bg-white px-3 py-2 text-foreground" /></label>
        <label className="flex flex-col gap-1">{$ui("To")}<input type="time" required value={formData.annual_end_time || ""} onChange={event => setFormData(previous => ({ ...previous, annual_end_time: event.target.value }))} className="rounded border border-input bg-white px-3 py-2 text-foreground" /></label>
      </>}
    </div>
  );
}
