import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Shift } from "../../types";
import { formatDate } from "../../utils";

interface CopyWeekModalProps {
  show: boolean;
  onClose: () => void;
  weekShifts: Shift[];
  weekDates: Date[];
  copyIncludeStaff: boolean;
  setCopyIncludeStaff: (v: boolean) => void;
  submitting: boolean;
  onCopyWeekSchedule: () => Promise<void>;
}

export const CopyWeekModal = memo(function CopyWeekModal({
  show,
  onClose,
  weekShifts,
  weekDates,
  copyIncludeStaff,
  setCopyIncludeStaff,
  submitting,
  onCopyWeekSchedule,
}: CopyWeekModalProps) {
  const $ui = useAppUiText();
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6 border border-border">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-primary flex items-center justify-center font-bold">
              <i className="ri-file-copy-2-line text-lg" />
            </div>
            <h3 className="text-base font-bold text-foreground">{$ui("Copy Week Schedule")}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs text-foreground">
          <p>{$ui("Duplicate all")}<span className="font-bold text-foreground">{weekShifts.length}{" "}{$ui("shifts")}</span>{$ui("from the current week to the following week.")}</p>

          <div className="p-3 bg-muted border border-border rounded-2xl space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{$ui("Current Week:")}</span>
              <span className="font-bold text-foreground">{$ui(formatDate(weekDates[0]))} – {$ui(formatDate(weekDates[6]))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{$ui("Target Next Week:")}</span>
              <span className="font-bold text-primary">
                {$ui((() => {
                  const nextMon = new Date(weekDates[0]);
                  nextMon.setDate(nextMon.getDate() + 7);
                  const nextSun = new Date(weekDates[6]);
                  nextSun.setDate(nextSun.getDate() + 7);
                  return `${formatDate(nextMon)} – ${formatDate(nextSun)}`;
                })())}
              </span>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border bg-white hover:bg-accent cursor-pointer">
            <input
              type="checkbox"
              checked={copyIncludeStaff}
              onChange={(e) => setCopyIncludeStaff(e.target.checked)}
              className="rounded border-input text-primary focus:ring-primary"
            />
            <div>
              <span className="font-bold text-foreground block">{$ui("Include Employee Assignments")}</span>
              <span className="text-[11px] text-muted-foreground">{$ui("Keep workers assigned on duplicate shifts")}</span>
            </div>
          </label>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-border text-foreground text-xs font-bold rounded-xl hover:bg-accent cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              onClick={onCopyWeekSchedule}
              disabled={submitting || weekShifts.length === 0}
              className="flex-1 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-[#1E293B] disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              {submitting ? $ui("Cloning...") : $ui("Clone {{value0}} Shifts", { value0: (weekShifts.length) })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
