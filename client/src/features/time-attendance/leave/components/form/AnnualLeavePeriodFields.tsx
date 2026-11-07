import type { Dispatch, SetStateAction } from "react";
import type { LeaveFormData } from "../../types";

export function AnnualLeavePeriodFields({ formData, setFormData }: { formData: LeaveFormData; setFormData: Dispatch<SetStateAction<LeaveFormData>> }) {
  if (formData.leave_type !== "annual") return null;
  const period = formData.annual_period || "daily";
  return (
    <div className="flex flex-wrap items-end gap-3 text-xs">
      <label className="flex flex-col gap-1">Leave period
        <select value={period} onChange={event => setFormData(previous => ({ ...previous, annual_period: event.target.value as "daily" | "hourly" | "half" }))} className="rounded border border-slate-300 bg-white px-3 py-2 text-slate-900">
          <option value="daily">Daily</option><option value="hourly">Hourly</option><option value="half">Half shift</option>
        </select>
      </label>
      {period === "hourly" && <>
        <label className="flex flex-col gap-1">From<input type="time" required value={formData.annual_start_time || ""} onChange={event => setFormData(previous => ({ ...previous, annual_start_time: event.target.value }))} className="rounded border border-slate-300 bg-white px-3 py-2 text-slate-900" /></label>
        <label className="flex flex-col gap-1">To<input type="time" required value={formData.annual_end_time || ""} onChange={event => setFormData(previous => ({ ...previous, annual_end_time: event.target.value }))} className="rounded border border-slate-300 bg-white px-3 py-2 text-slate-900" /></label>
      </>}
    </div>
  );
}
