import { memo } from "react";
import { LeaveApprovalFlowStepModal } from "@/features/leave-holidays";
import type { BranchApprovalFlowSectionProps } from "./approvalFlow/types";
import { useBranchApprovalFlow } from "./approvalFlow/useBranchApprovalFlow";
import { BranchApprovalFlowHeader } from "./approvalFlow/BranchApprovalFlowHeader";
import { BranchApprovalFlowTable } from "./approvalFlow/BranchApprovalFlowTable";
import { BranchApprovalFlowApplyTo } from "./approvalFlow/BranchApprovalFlowApplyTo";
import { FloatingAlert } from "@/components/alerts";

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
    <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden font-sans">
      {/* Toast */}
      {savedToast && <FloatingAlert message={savedToast} />}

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
