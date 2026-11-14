import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { BranchFormState } from "../../types";

interface BranchScheduleTabProps {
  form: BranchFormState;
  setForm: React.Dispatch<React.SetStateAction<BranchFormState>>;
}

export function BranchScheduleTab({ form, setForm }: BranchScheduleTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[12px] font-bold text-foreground">{$ui("Work Schedule & Grace Policy")}</label>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Configure shift hours and the chance given to branch employees for late arrivals and early timeouts.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] text-foreground mb-1 font-semibold">{$ui("Check-In Start Time")}</label>
          <input
            type="time"
            value={form.work_start_time}
            onChange={(e) => setForm({ ...form, work_start_time: e.target.value })}
            className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-[#0088cc]"
          />
          <p className="text-[10px] text-muted-foreground mt-1">{$ui("Check-ins after this time calculate late minutes")}</p>
        </div>
        <div>
          <label className="block text-[11px] text-foreground mb-1 font-semibold">{$ui("Check-Out End Time")}</label>
          <input
            type="time"
            value={form.work_end_time}
            onChange={(e) => setForm({ ...form, work_end_time: e.target.value })}
            className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-[#0088cc]"
          />
          <p className="text-[10px] text-muted-foreground mt-1">{$ui("Check-outs before this time count as early leave")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0088cc]/5 p-3.5 rounded-xl border border-[#0088cc]/15">
        <div>
          <label className="block text-[11px] text-[#0088cc] mb-1 font-bold">{$ui("Late Arrival Grace (Minutes Chance)")}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              max="120"
              value={form.late_grace_minutes}
              onChange={(e) => setForm({ ...form, late_grace_minutes: e.target.value })}
              className="w-full px-3 py-2 bg-white border border-border rounded-lg text-xs font-semibold text-foreground focus:outline-none focus:border-[#0088cc]"
              placeholder="15"
            />
            <span className="absolute right-3 top-2 text-[10px] text-muted-foreground">{$ui("mins chance")}</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">{$ui("Chance given for arriving late. Within this window, employee is marked On Time.")}</p>
        </div>
        <div>
          <label className="block text-[11px] text-[#0088cc] mb-1 font-bold">{$ui("Early Departure Grace (Minutes Chance)")}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              max="120"
              value={form.early_leave_grace_minutes}
              onChange={(e) => setForm({ ...form, early_leave_grace_minutes: e.target.value })}
              className="w-full px-3 py-2 bg-white border border-border rounded-lg text-xs font-semibold text-foreground focus:outline-none focus:border-[#0088cc]"
              placeholder="15"
            />
            <span className="absolute right-3 top-2 text-[10px] text-muted-foreground">{$ui("mins chance")}</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">{$ui("Employees leaving within this window of shift end are not flagged with early penalty.")}</p>
        </div>
      </div>
    </div>
  );
}
