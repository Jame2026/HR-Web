import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitPlan, Enrollment } from "../types";
import { initials } from "../constants";

interface PlanDrawerProps {
  selectedPlan: BenefitPlan | null;
  enrollments: Enrollment[];
  canManage: boolean;
  onClose: () => void;
  onOpenEditPlan: (plan: BenefitPlan) => void;
  onDeletePlan: (plan: BenefitPlan) => void;
  onOpenEnrollModal: (planId: string) => void;
  onToggleEnrollmentStatus: (enrollment: Enrollment) => void;
}

export const PlanDrawer = memo(function PlanDrawer({
  selectedPlan,
  enrollments,
  canManage,
  onClose,
  onOpenEditPlan,
  onDeletePlan,
  onOpenEnrollModal,
  onToggleEnrollmentStatus,
}: PlanDrawerProps) {
  const $ui = useAppUiText();
  if (!selectedPlan) return null;

  const planEnrollments = enrollments.filter((e) => e.plan_id === selectedPlan.id);
  const enrolledCount = planEnrollments.filter((e) => e.status === "enrolled").length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />
      <div className="relative w-full sm:w-[500px] bg-white h-full overflow-y-auto shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
        <div>
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-foreground">{selectedPlan.name}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedPlan.provider} · {selectedPlan.type}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {canManage && (
                <>
                  <button
                    onClick={() => onOpenEditPlan(selectedPlan)}
                    className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
                    title={$ui("Edit Plan")}
                  >
                    <i className="ri-edit-line text-base" />
                  </button>
                  <button
                    onClick={() => onDeletePlan(selectedPlan)}
                    className="p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title={$ui("Delete Plan")}
                  >
                    <i className="ri-delete-bin-line text-base" />
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
              >
                <i className="ri-close-line text-lg" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Financial Overview Card */}
            <div className="p-5 bg-gradient-to-r from-primary to-[#17254E] rounded-3xl text-white shadow-md">
              <span className="text-[10px] font-bold text-white/70 uppercase tracking-wider block">{$ui("Max Annual Coverage Limit")}</span>
              <p className="text-3xl font-black text-white mt-1">
                ${$ui(Number(selectedPlan.coverage_amount || 0).toLocaleString())}
              </p>
              <div className="flex items-center gap-2 mt-2 text-xs text-white/80">
                <span>{$ui("Employee Contrib: $")}{$ui(Number(selectedPlan.employee_contribution || 0).toLocaleString())}/mo</span>
                <span>·</span>
                <span>{$ui("Seats:")}{" "}{selectedPlan.eligible_count}</span>
              </div>
            </div>

            {selectedPlan.description && (
              <div>
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Plan Terms & Policy Summary")}</span>
                <p className="text-xs text-foreground bg-muted rounded-2xl p-3.5 border border-border leading-relaxed">
                  {selectedPlan.description}
                </p>
              </div>
            )}

            {/* Enrolled Staff List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Enrolled Team Members (")}{enrolledCount})
                </span>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {planEnrollments.map((e) => {
                  const emp = e.employees;
                  return (
                    <div
                      key={e.id}
                      className="p-3 bg-muted rounded-2xl border border-border flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold text-[10px]">
                          {initials(emp?.first_name, emp?.last_name)}
                        </div>
                        <div>
                          <p className="font-bold text-foreground">
                            {emp?.last_name} {emp?.first_name}
                          </p>
                          <p className="text-[10px] text-muted-foreground">{emp?.role} · {emp?.department}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => onToggleEnrollmentStatus(e)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer ${
                          e.status === "enrolled"
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-200 text-foreground hover:bg-slate-300"
                        }`}
                      >
                        {e.status.replace("_", " ")}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-border flex gap-2">
          <button
            onClick={() => onOpenEnrollModal(selectedPlan.id)}
            className="flex-1 py-2.5 bg-primary hover:bg-primary text-primary-foreground font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer"
          >{$ui("+ Enroll Staff")}</button>
          {canManage && (
            <button
              onClick={() => onOpenEditPlan(selectedPlan)}
              className="px-4 py-2.5 bg-muted hover:bg-accent text-foreground font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >{$ui("Edit Plan")}</button>
          )}
        </div>
      </div>
    </div>
  );
});
