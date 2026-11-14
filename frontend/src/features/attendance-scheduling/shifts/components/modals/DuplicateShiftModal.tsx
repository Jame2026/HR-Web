import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Shift } from "../../types";

interface DuplicateShiftModalProps {
  show: boolean;
  onClose: () => void;
  selectedShift: Shift | null;
  duplicateDate: string;
  setDuplicateDate: (d: string) => void;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export const DuplicateShiftModal = memo(function DuplicateShiftModal({
  show,
  onClose,
  selectedShift,
  duplicateDate,
  setDuplicateDate,
  submitting,
  onSubmit,
}: DuplicateShiftModalProps) {
  const $ui = useAppUiText();
  if (!show || !selectedShift) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h3 className="text-[15px] font-bold text-foreground">{$ui("Duplicate Shift")}</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-muted-foreground">{$ui("Clone")}<span className="font-bold text-foreground">{selectedShift.name}</span>{$ui("to a new date:")}</p>
          <div>
            <label className="block text-[12px] font-semibold text-foreground mb-1">{$ui("Target Date *")}</label>
            <input
              required
              type="date"
              value={duplicateDate}
              onChange={(e) => setDuplicateDate(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent rounded-lg cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-[#1F336A] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? $ui("Duplicating...") : $ui("Duplicate")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
