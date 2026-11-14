import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import type { Employee } from "../../types";
import type { OvertimeStatus } from "../../types/overtimeTypes";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface OvertimeApprovalSectionProps {
  formMode: "direct" | "request" | "request_for";
  employees: Employee[];
  approvalStatus: OvertimeStatus;
  setApprovalStatus: (v: OvertimeStatus) => void;
  approverEmployeeId: string;
  setApproverEmployeeId: (v: string) => void;
  rejectionReason: string;
  setRejectionReason: (v: string) => void;
  approvalDate: string;
  setApprovalDate: (v: string) => void;
}

export const OvertimeApprovalSection = memo(function OvertimeApprovalSection({
  formMode,
  employees,
  approvalStatus,
  setApprovalStatus,
  approverEmployeeId,
  setApproverEmployeeId,
  rejectionReason,
  setRejectionReason,
  approvalDate,
  setApprovalDate,
}: OvertimeApprovalSectionProps) {
  const $ui = useAppUiText();
  const isRequestMode = formMode === "request" || formMode === "request_for";
  const id = useId();

  const statusOptions: { value: OvertimeStatus; label: string; color: string }[] = [
    { value: "pending", label: "Pending Review", color: "amber" },
    { value: "approved", label: "Approved", color: "emerald" },
    { value: "rejected", label: "Rejected", color: "rose" },
  ];

  const colorMap: Record<string, string> = {
    amber:
      "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300",
    emerald:
      "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
    rose: "border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300",
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-border shadow-2xs space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <span className="w-7 h-7 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center text-sm">
          <i className="ri-shield-check-line font-bold" />
        </span>
        <div>
          <h3 className="text-xs font-bold text-foreground">{$ui("Approval Information")}</h3>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {isRequestMode
              ? $ui("This request will be sent for manager review.")
              : $ui("Record the approval details for this overtime entry.")}
          </p>
        </div>
      </div>

      {/* Request Mode: info banner only */}
      {isRequestMode ? (
        <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50">
          <i className="ri-time-line text-amber-500 dark:text-amber-400 text-sm mt-0.5 shrink-0" />
          <div className="text-xs text-amber-700 dark:text-amber-300">
            <p className="font-bold mb-0.5">{$ui("Pending Approval")}</p>
            <p className="text-[11px] opacity-80">{$ui("Once submitted, this request will be reviewed by your manager or HR. You will be notified when a decision is made.")}</p>
          </div>
        </div>
      ) : (
        // Direct Entry Mode: full approval form
        <div className="space-y-4">
          {/* Approval Status */}
          <fieldset>
            <legend className="block text-xs font-bold text-foreground mb-2">{$ui("Approval Status")}<span className="text-rose-400">*</span>
            </legend>
            <div className="flex gap-2 flex-wrap">
              {statusOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={approvalStatus === opt.value}
                  onClick={() => setApprovalStatus(opt.value)}
                  className={`flex-1 min-w-[100px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                    approvalStatus === opt.value
                      ? colorMap[opt.color]
                      : "border-border bg-muted text-muted-foreground hover:border-input"
                  }`}
                >
                  {opt.value === "pending" && <i className="ri-time-line text-xs" />}
                  {opt.value === "approved" && <i className="ri-checkbox-circle-line text-xs" />}
                  {opt.value === "rejected" && <i className="ri-close-circle-line text-xs" />}
                  {$ui(opt.label)}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Approved By */}
          {approvalStatus === "approved" && (
            <>
              <div>
                <label htmlFor={`${id}-approver`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Approved By")}<span className="text-rose-400">*</span>
                </label>
                <select
                  id={`${id}-approver`}
                  value={approverEmployeeId}
                  onChange={(e) => setApproverEmployeeId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 dark:focus:ring-sky-500/30 focus:border-primary dark:focus:border-sky-500 transition-all appearance-none cursor-pointer"
                >
                  <option value="">{$ui("— Select Approver —")}</option>
                  {employees.map((emp) => {
                    const bioId = formatBiometricId(emp.biometric_user_id, emp.branches?.name);
                    return (
                      <option key={emp.id} value={emp.id}>
                        {getAttendanceEmployeeName(emp)}
                        {bioId ? $ui("[{{value0}}]", { value0: (bioId) }) : ""}
                        {emp.role ? $ui("({{value0}})", { value0: (emp.role) }) : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor={`${id}-approval-date`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Approval Date")}</label>
                <input
                  id={`${id}-approval-date`}
                  type="date"
                  value={approvalDate}
                  onChange={(e) => setApprovalDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 dark:focus:ring-sky-500/30 focus:border-primary dark:focus:border-sky-500 transition-all"
                />
              </div>
            </>
          )}

          {/* Rejection Reason */}
          {approvalStatus === "rejected" && (
            <div>
              <label htmlFor={`${id}-rejection`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Rejection Reason")}<span className="text-rose-400">*</span>
              </label>
              <textarea
                id={`${id}-rejection`}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                placeholder={$ui("Explain why this overtime request is rejected...")}
                className="w-full px-3 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-400 transition-all resize-none placeholder:text-muted-foreground"
              />
            </div>
          )}

          {/* Pending note */}
          {approvalStatus === "pending" && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-muted border border-border">
              <i className="ri-information-line text-muted-foreground text-sm mt-0.5 shrink-0" />
              <p className="text-[11px] text-muted-foreground">{$ui("The status will be saved as")}<strong>{$ui("Pending Review")}</strong>{$ui(". You can approve or reject this record from the overtime list at any time.")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
