import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { createPortal } from "react-dom";
import { EmployeeSearchSelect } from "@/features/employees-hr";
import type { Employee, LeaveFormData } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { calculateDays } from "../../dateUtils";
import { LeaveRequestDateFields } from "./LeaveRequestDateFields";
import { AnnualLeavePeriodFields } from "../form/AnnualLeavePeriodFields";
import { useAnnualLeavePreview } from "../../hooks/useAnnualLeavePreview";

interface LeaveRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  employees: Employee[];
  myEmployee: Employee | null;
  myApproverName: string;
  canManage: boolean;
  submitting: boolean;
  getRemaining: (empId: string, type: string) => number | null;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const LeaveRequestModal = memo(function LeaveRequestModal({
  isOpen,
  onClose,
  formData,
  setFormData,
  employees,
  myEmployee,
  myApproverName,
  canManage,
  submitting,
  getRemaining,
  onSubmit,
}: LeaveRequestModalProps) {
  const $ui = useAppUiText();
  const activeEmpId = formData.employee_id || myEmployee?.id || "";
  const annualPreview = useAnnualLeavePreview(activeEmpId, formData);
  if (!isOpen) return null;
  const requestedDays = formData.leave_type === "annual" ? annualPreview.days : calculateDays(formData.start_date, formData.end_date);
  const remainingDays = activeEmpId ? getRemaining(activeEmpId, formData.leave_type) : null;
  const isOverBalance = remainingDays !== null && requestedDays > remainingDays;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-extrabold text-foreground">{$ui("Request Leave of Absence")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Submit a time off application for managerial approval")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {canManage && employees.length > 1 && (
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Request For Employee *")}</label>
              <EmployeeSearchSelect
                employees={employees}
                value={formData.employee_id || myEmployee?.id || ""}
                onChange={(id) => setFormData((prev) => ({ ...prev, employee_id: id }))}
                placeholder={$ui("Search employee...")}
              />
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Leave Type Category *")}</label>
            <div className="relative">
              <select
                value={formData.leave_type}
                onChange={(e) => setFormData((prev) => ({ ...prev, leave_type: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer appearance-none pr-10"
              >
                {Object.keys(LEAVE_TYPE_CONFIG).map((t) => {
                  const cfg = LEAVE_TYPE_CONFIG[t];
                  return (
                    <option key={t} value={t}>
                      {$ui(cfg.label)}
                    </option>
                  );
                })}
              </select>
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground flex items-center">
                <i className="ri-arrow-down-s-line text-base" />
              </div>
            </div>
          </div>

          <LeaveRequestDateFields
            formData={formData}
            setFormData={setFormData}
            requestedDays={requestedDays}
            remainingDays={remainingDays}
            isOverBalance={isOverBalance}
          />
          <AnnualLeavePeriodFields formData={formData} setFormData={setFormData} />
          {annualPreview.error && formData.leave_type === "annual" && <p className="text-xs text-rose-600">{annualPreview.error}</p>}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Reason / Justification *")}</label>
              <span
                className={`text-[10px] font-bold ${
                  (formData.reason || "").trim().length >= 50
                    ? "text-emerald-600"
                    : "text-amber-600"
                }`}
              >
                {(formData.reason || "").trim().length}{$ui("/ 50 characters min")}{(formData.reason || "").trim().length < 50 &&
                  $ui("({{value0}} more needed)", { value0: (50 - (formData.reason || "").trim().length) })}
              </span>
            </div>
            <textarea
              required
              rows={3}
              minLength={50}
              value={formData.reason}
              onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder={$ui("Please provide a detailed explanation for your leave request (at least 50 characters)...")}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
            />
            {(formData.reason || "").trim().length < 50 && (
              <p className="text-[10px] text-amber-600 mt-0.5">
                <i className="ri-information-line mr-0.5" />{$ui("A detailed reason of at least 50 characters is required for manager approval.")}</p>
            )}
          </div>

          <div className="p-3 bg-muted rounded-xl border border-border text-xs text-foreground flex items-center gap-2">
            <i className="ri-shield-user-line text-primary text-base shrink-0" />
            <span>{$ui("Approver:")}<strong className="text-foreground">{myApproverName}</strong>
            </span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-bold text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || isOverBalance || (formData.reason || "").trim().length < 50}
              className="px-5 py-2 text-xs font-bold text-primary-foreground bg-primary hover:bg-[#1f336b] rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? $ui("Submitting...") : $ui("Submit Request")}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});
