import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Offboarding, EditOffboardingForm } from "../../types";
import { EXIT_REASONS, STATUS_CONFIG } from "../../constants";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface EditOffboardingModalProps {
  editingOffboarding: Offboarding | null;
  onClose: () => void;
  editForm: EditOffboardingForm;
  setEditForm: React.Dispatch<React.SetStateAction<EditOffboardingForm>>;
  savingEdit: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const EditOffboardingModal = memo(function EditOffboardingModal({
  editingOffboarding,
  onClose,
  editForm,
  setEditForm,
  savingEdit,
  onSubmit,
}: EditOffboardingModalProps) {
  const $ui = useAppUiText();
  if (!editingOffboarding) return null;

  const emp = editingOffboarding.employees;
  const fullName = emp ? formatKhmerFullName(emp) : "Departing Staff";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Edit Offboarding Details")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{fullName}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {/* Stage Status */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Current Lifecycle Stage")}</label>
            <select
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
            >
              {Object.keys(STATUS_CONFIG).map((s) => (
                <option key={s} value={s}>
                  {$ui(STATUS_CONFIG[s].label)}
                </option>
              ))}
            </select>
          </div>

          {/* Last Working Day */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Effective Last Working Day")}</label>
            <DatePickerDMY
              required
              value={editForm.last_day}
              onChange={(iso) => setEditForm({ ...editForm, last_day: iso })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {/* Departure Reason */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Departure Reason")}</label>
            <select
              value={editForm.reason}
              onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
            >
              {EXIT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Internal Notes / Handover Instructions")}</label>
            <textarea
              rows={3}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              placeholder={$ui("Internal departure notes...")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {savingEdit ? $ui("Saving...") : $ui("Save Changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
