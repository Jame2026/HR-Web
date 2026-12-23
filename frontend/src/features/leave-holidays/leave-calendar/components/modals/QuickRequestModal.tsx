import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { EmployeeSearchSelect } from "@/features/employees-hr";
import type { Employee, LeaveFormData } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { useAnnualLeavePreview } from "../../../leave/hooks/useAnnualLeavePreview";

interface QuickRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  employees: Employee[];
  myEmployee: Employee | null;
  canManage: boolean;
  submitting: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void | Promise<void>;
}

export const QuickRequestModal = memo(function QuickRequestModal({
  isOpen,
  onClose,
  formData,
  setFormData,
  employees,
  myEmployee,
  canManage,
  submitting,
  onSubmit,
}: QuickRequestModalProps) {
  const $ui = useAppUiText();
  const preview = useAnnualLeavePreview(isOpen ? formData.employee_id || myEmployee?.id || "" : "", { ...formData, remark: "" });
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-extrabold text-foreground">{$ui("Schedule Leave Request")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Quickly book time off on the team availability calendar")}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {/* Employee Picker */}
          {canManage && employees.length > 1 && (
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Select Employee *")}</label>
              <EmployeeSearchSelect
                employees={employees}
                value={formData.employee_id || myEmployee?.id || ""}
                onChange={(id) => setFormData({ ...formData, employee_id: id })}
                placeholder={$ui("Search employee...")}
              />
            </div>
          )}

          {/* Leave Type */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Leave Type Category *")}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.keys(LEAVE_TYPE_CONFIG).map((t) => {
                const cfg = LEAVE_TYPE_CONFIG[t];
                const isSelected = formData.leave_type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFormData({ ...formData, leave_type: t })}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-muted border-border text-foreground hover:bg-accent"
                    }`}
                  >
                    <i className={`${cfg.icon} text-sm ${isSelected ? "text-white" : cfg.text}`} />
                    <span className="text-xs font-bold truncate">{$ui(cfg.label)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start & End Dates */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Start Date *")}</label>
              <input
                type="date"
                required
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("End Date *")}</label>
              <input
                type="date"
                required
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
              />
            </div>
          </div>

          {/* Working Days Duration Banner */}
          {formData.start_date && formData.end_date && (
            <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
              <span>{$ui("Working Days:")}</span>
              <strong className="font-extrabold">{preview.loading ? "…" : preview.days}{" "}{$ui("working days")}</strong>
            </div>
          )}
          {preview.error && <p className="text-xs text-rose-600">{preview.error}</p>}

          {/* Reason */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Reason / Additional Context")}</label>
            <textarea
              rows={3}
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              placeholder={$ui("Provide a brief explanation for time off request...")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none leading-relaxed"
            />
          </div>

          {/* Bottom Actions */}
          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? $ui("Submitting...") : $ui("Submit Leave Application")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
