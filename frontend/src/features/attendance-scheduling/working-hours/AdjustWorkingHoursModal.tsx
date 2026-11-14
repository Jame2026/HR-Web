import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { BranchScheduleData, WorkingHoursFormState } from "./types";
import { AutoCheckoutField } from "./AutoCheckoutField";

interface Props {
  isOpen: boolean;
  branch: BranchScheduleData;
  formState: WorkingHoursFormState;
  setFormState: React.Dispatch<React.SetStateAction<WorkingHoursFormState>>;
  saving: boolean;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
}

export function AdjustWorkingHoursModal({ isOpen, branch, formState, setFormState, saving, onClose, onSave }: Props) {
  const $ui = useAppUiText();
  const is24h = formState.morning_check_in_start?.slice(0, 5) === "00:00" && formState.morning_check_in_end?.slice(0, 5) === "23:59";
  const [isCustomWindow, setIsCustomWindow] = useState(!is24h);

  useEffect(() => { setIsCustomWindow(!is24h); }, [isOpen, is24h]);

  const toggleWindowMode = (custom: boolean) => {
    setIsCustomWindow(custom);
    setFormState((p) => ({
      ...p,
      morning_check_in_start: custom ? "06:00" : "00:00", morning_check_in_end: custom ? "10:00" : "23:59",
      morning_check_out_start: custom ? "11:30" : "00:00", morning_check_out_end: custom ? "13:30" : "23:59",
      afternoon_check_in_start: custom ? "12:30" : "00:00", afternoon_check_in_end: custom ? "14:30" : "23:59",
      afternoon_check_out_start: custom ? "16:00" : "00:00", afternoon_check_out_end: custom ? "22:00" : "23:59",
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl border border-border shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">{$ui("Edit Working Hours")}</h3>
            <p className="text-xs text-muted-foreground">{branch.name}</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer p-1 rounded-lg hover:bg-accent">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={onSave} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
          {/* Punch Mode */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">{$ui("Daily Punch Mode")}</label>
            <div className="grid grid-cols-2 p-1 bg-muted rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setFormState((p) => ({ ...p, is_four_punch_enabled: false }))}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${!formState.is_four_punch_enabled ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"}`}
              >{$ui("2 Punches / Day")}</button>
              <button
                type="button"
                onClick={() => setFormState((p) => ({ ...p, is_four_punch_enabled: true }))}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${formState.is_four_punch_enabled ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"}`}
              >{$ui("4 Punches / Day")}</button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {!formState.is_four_punch_enabled ? $ui("Morning check-in & evening check-out (lunch is auto-deducted)") : $ui("Morning check-in, lunch out/in, and evening check-out")}
            </p>
          </div>
          {/* Shift & Lunch Hours */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Work Start")}</label>
              <input type="time" required value={formState.work_start_time} onChange={(e) => setFormState((p) => ({ ...p, work_start_time: e.target.value }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Work End")}</label>
              <input type="time" required value={formState.work_end_time} onChange={(e) => setFormState((p) => ({ ...p, work_end_time: e.target.value }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Lunch Break Start")}</label>
              <input type="time" required value={formState.break_start_time} onChange={(e) => setFormState((p) => ({ ...p, break_start_time: e.target.value }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Lunch Break End")}</label>
              <input type="time" required value={formState.break_end_time} onChange={(e) => setFormState((p) => ({ ...p, break_end_time: e.target.value }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
          </div>
          {/* Grace Tolerances */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Late Grace (minutes)")}</label>
              <input type="number" min="0" max="120" value={formState.late_grace_minutes} onChange={(e) => setFormState((p) => ({ ...p, late_grace_minutes: parseInt(e.target.value, 10) || 0 }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="block text-foreground mb-1 font-medium">{$ui("Early Leave Grace (minutes)")}</label>
              <input type="number" min="0" max="120" value={formState.early_leave_grace_minutes} onChange={(e) => setFormState((p) => ({ ...p, early_leave_grace_minutes: parseInt(e.target.value, 10) || 0 }))} className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
          </div>

          {/* Punch Windows */}
          <div className="pt-2 border-t border-border space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">{$ui("Punch Scanning Windows")}</label>
              <div className="flex items-center p-0.5 bg-muted rounded-lg">
                <button
                  type="button"
                  onClick={() => toggleWindowMode(false)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${!isCustomWindow ? "bg-white text-foreground shadow-xs" : "text-muted-foreground"}`}
                >{$ui("Anytime (24/7)")}</button>
                <button
                  type="button"
                  onClick={() => toggleWindowMode(true)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${isCustomWindow ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground"}`}
                >{$ui("Custom Windows")}</button>
              </div>
            </div>

            {isCustomWindow && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-0.5">{$ui("Check-In Window")}</label>
                    <div className="flex items-center gap-1 font-mono">
                      <input type="time" value={formState.morning_check_in_start} onChange={(e) => setFormState((p) => ({ ...p, morning_check_in_start: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                      <span className="text-muted-foreground">–</span>
                      <input type="time" value={formState.morning_check_in_end} onChange={(e) => setFormState((p) => ({ ...p, morning_check_in_end: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-0.5">{$ui("Check-Out Window")}</label>
                    <div className="flex items-center gap-1 font-mono">
                      <input type="time" value={formState.afternoon_check_out_start} onChange={(e) => setFormState((p) => ({ ...p, afternoon_check_out_start: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                      <span className="text-muted-foreground">–</span>
                      <input type="time" value={formState.afternoon_check_out_end} onChange={(e) => setFormState((p) => ({ ...p, afternoon_check_out_end: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                    </div>
                  </div>
                </div>

                {formState.is_four_punch_enabled && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[11px] text-muted-foreground mb-0.5">{$ui("Lunch Out Window")}</label>
                      <div className="flex items-center gap-1 font-mono">
                        <input type="time" value={formState.morning_check_out_start} onChange={(e) => setFormState((p) => ({ ...p, morning_check_out_start: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                        <span className="text-muted-foreground">–</span>
                        <input type="time" value={formState.morning_check_out_end} onChange={(e) => setFormState((p) => ({ ...p, morning_check_out_end: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-muted-foreground mb-0.5">{$ui("Lunch In Window")}</label>
                      <div className="flex items-center gap-1 font-mono">
                        <input type="time" value={formState.afternoon_check_in_start} onChange={(e) => setFormState((p) => ({ ...p, afternoon_check_in_start: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                        <span className="text-muted-foreground">–</span>
                        <input type="time" value={formState.afternoon_check_in_end} onChange={(e) => setFormState((p) => ({ ...p, afternoon_check_in_end: e.target.value }))} className="w-full px-1.5 py-1 bg-muted border border-border rounded text-xs" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Auto Check-Out Control */}
          <AutoCheckoutField formState={formState} setFormState={setFormState} />

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button type="button" disabled={saving} onClick={onClose} className="px-3.5 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 text-foreground rounded-lg font-medium cursor-pointer transition-colors">{$ui("Cancel")}</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground rounded-lg font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60">
              {saving ? $ui("Saving...") : $ui("Save Policy")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
