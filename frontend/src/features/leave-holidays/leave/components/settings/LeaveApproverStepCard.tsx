import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import {
  type ApproverStepConfig,
  mapEmployeeToApprover,
} from "../../services/leaveApprovalFlowService";
import { LeaveApproverSearchSelect } from "./LeaveApproverSearchSelect";

interface LeaveApproverStepCardProps {
  step: ApproverStepConfig;
  allEmployees: Employee[];
  canDelete: boolean;
  onUpdateStep: (updated: ApproverStepConfig) => void;
  onDeleteStep: (id: string) => void;
}

export const LeaveApproverStepCard = memo(function LeaveApproverStepCard({
  step,
  allEmployees,
  canDelete,
  onUpdateStep,
  onDeleteStep,
}: LeaveApproverStepCardProps) {
  const $ui = useAppUiText();
  const handleAddApprover = (emp: Employee) => {
    if (step.approvers.some((a) => a.id === emp.id)) return;
    onUpdateStep({
      ...step,
      approvers: [...step.approvers, mapEmployeeToApprover(emp)],
    });
  };

  const handleRemoveApprover = (id: string) => {
    onUpdateStep({
      ...step,
      approvers: step.approvers.filter((a) => a.id !== id),
    });
  };

  return (
    <div className="border border-border rounded-2xl bg-white shadow-2xs relative">
      {/* Header bar */}
      <div className="bg-[#0088cc] text-white px-4 py-2.5 flex items-center justify-between rounded-t-2xl shadow-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-xs tracking-wide">{step.stepTitle}</span>
          <span className="text-[10.5px] px-2.5 py-0.5 bg-white/20 rounded-full font-medium backdrop-blur-xs">
            {step.condition === "OR" ? $ui("Any Approver (OR)") : $ui("All Approvers (AND)")}
          </span>
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={() => onDeleteStep(step.id)}
            className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs transition-colors cursor-pointer"
            title={$ui("Delete Step")}
          >
            <i className="ri-delete-bin-line text-xs" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-3.5 text-xs">
        {/* Step settings */}
        <div className="flex items-center justify-between gap-3 flex-wrap bg-muted p-2.5 rounded-xl border border-border">
          <div className="flex items-center gap-2.5">
            <span className="text-muted-foreground font-semibold text-xs flex items-center gap-1.5">
              <i className="ri-sound-module-line text-[#0088cc]" />{$ui("Condition:")}</span>
            <select
              value={step.condition}
              onChange={(e) =>
                onUpdateStep({ ...step, condition: e.target.value as "OR" | "AND" })
              }
              className="px-3 py-1.5 border border-border rounded-lg text-xs bg-white text-foreground font-bold focus:outline-none focus:border-[#0088cc] shadow-2xs cursor-pointer"
            >
              <option value="OR">{$ui("OR (Any one approver can approve)")}</option>
              <option value="AND">{$ui("AND (All approvers must approve)")}</option>
            </select>
          </div>
        </div>

        {/* Searchable Approver Selector (at top) */}
        <LeaveApproverSearchSelect
          availableEmployees={allEmployees.filter((e) => !step.approvers.some((a) => a.id === e.id))}
          onAddApprover={handleAddApprover}
        />

        {/* Approver list */}
        <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-muted">
          {step.approvers.map((appr, idx) => (
            <div key={appr.id}>
              {idx > 0 && (
                <div className="text-center py-1 text-[10px] font-bold text-muted-foreground bg-muted uppercase tracking-widest border-y border-border">
                  {step.condition}
                </div>
              )}
              <div className="p-2.5 flex items-center justify-between bg-white hover:bg-accent transition-colors">
                <div className="flex items-center gap-3">
                  {appr.avatar_url ? (
                    <img
                      src={appr.avatar_url}
                      alt={appr.name}
                      className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#0088cc]/10 text-[#0088cc] font-bold text-xs flex items-center justify-center shrink-0 border border-[#0088cc]/20">
                      {appr.name[0]?.toUpperCase() || "A"}
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-foreground text-xs">
                      {appr.name}
                    </div>
                    <div className="text-[10.5px] text-muted-foreground font-medium mt-0.2">
                      {appr.role}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveApprover(appr.id)}
                  className="w-7 h-7 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer transition-colors"
                  title={$ui("Remove Approver")}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              </div>
            </div>
          ))}
          {step.approvers.length === 0 && (
            <div className="p-4 text-center text-muted-foreground text-xs italic flex items-center justify-center gap-1.5">
              <i className="ri-information-line text-sm" />
              <span>{$ui("No approvers in this step yet. Search above to add approvers.")}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

