import { memo } from "react";
import { LeaveApprovalFlowStepModal } from "@/features/time-attendance/leave/components/settings/approval-flow/LeaveApprovalFlowStepModal";
import type { BranchApprovalFlowSectionProps } from "./approvalFlow/types";
import { useBranchApprovalFlow } from "./approvalFlow/useBranchApprovalFlow";
import { BranchApprovalFlowHeader } from "./approvalFlow/BranchApprovalFlowHeader";
import { BranchApprovalFlowTable } from "./approvalFlow/BranchApprovalFlowTable";
import { BranchApprovalFlowApplyTo } from "./approvalFlow/BranchApprovalFlowApplyTo";

export type { BranchApprovalFlowSectionProps } from "./approvalFlow/types";

export const BranchApprovalFlowSection = memo(function BranchApprovalFlowSection({
  branchId,
  branchName = "Business Unit",
  canManage,
}: BranchApprovalFlowSectionProps) {
  const {
    steps,
    employees,
    savedToast,
    isStepModalOpen,
    editingStepIndex,
    handleOpenAddStep,
    handleOpenEditStep,
    handleSaveStep,
    handleDeleteStep,
    handleResetDefault,
    handleSave,
    closeStepModal,
  } = useBranchApprovalFlow(branchId, branchName);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden font-sans">
      {/* Toast */}
      {savedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150">
          <i className="ri-checkbox-circle-fill text-emerald-600 text-sm" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Section Header */}
      <BranchApprovalFlowHeader
        branchName={branchName}
        canManage={canManage}
        onResetDefault={handleResetDefault}
        onSave={handleSave}
      />

      {/* Table UI and Apply To */}
      <div className="p-4 sm:p-6 space-y-0 w-full">
        <BranchApprovalFlowTable
          steps={steps}
          canManage={canManage}
          onAddStep={handleOpenAddStep}
          onEditStep={handleOpenEditStep}
          onDeleteStep={handleDeleteStep}
        />

        <BranchApprovalFlowApplyTo branchName={branchName} />
      </div>

      {/* Step Modal */}
      {isStepModalOpen && (
        <LeaveApprovalFlowStepModal
          isOpen={isStepModalOpen}
          onClose={closeStepModal}
          onSave={handleSaveStep}
          initialStep={editingStepIndex !== null ? steps[editingStepIndex] : null}
          stepIndex={editingStepIndex !== null ? steps[editingStepIndex].step : steps.length + 1}
          employees={employees}
        />
      )}
    </div>
  );
});
