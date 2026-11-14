import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { OfferLetter } from "../../types";
import type { WorkflowModalType } from "../../hooks/useOfferLetters";
import { useBranchScope } from "@/context/BranchContext";
import { isHrDivisionScope } from "@/services/formLogoService";
import { OfferWorkflowActions } from "./OfferWorkflowActions";

interface CandidateActionsWidgetProps {
  currentStage?: string;
  onUpdateStage: (stage: string) => void;
  onDelete: () => void;
  onOpenCandidateApproval?: () => void;
  onOpenSalaryProposal?: () => void;
  activeOffer?: OfferLetter | null;
  onOpenOfferWorkflow?: (type: WorkflowModalType) => void;
  onExportPdf?: (offer: OfferLetter) => void;
}

export const CandidateActionsWidget = memo(function CandidateActionsWidget({
  currentStage,
  onUpdateStage,
  onDelete,
  onOpenCandidateApproval,
  onOpenSalaryProposal,
  activeOffer,
  onOpenOfferWorkflow,
  onExportPdf,
}: CandidateActionsWidgetProps) {
  const $ui = useAppUiText();
  const { effectiveBranchName } = useBranchScope();
  const isCurrentScopeHr = isHrDivisionScope(effectiveBranchName);

  const isHired = currentStage === "hired";
  const isRejected = currentStage === "rejected";

  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs space-y-3">
      <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("APPLICATION ACTIONS")}</span>

      {/* When already hired, show the green onboarding status & shortcut */}
      {isHired && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-sm text-center space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 text-emerald-800 font-black text-xs">
            <i className="ri-checkbox-circle-fill text-emerald-600 text-base" />{$ui("Candidate Hired")}</div>
          <Link
            to="/onboarding"
            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors block"
          >
            <i className="ri-user-received-2-line" />{$ui("View in Onboarding")}</Link>
        </div>
      )}

      {/* Candidate Approval Form action button */}
      {["selected", "candidate_approval"].includes(currentStage || "") && onOpenCandidateApproval && (
        <button
          type="button"
          onClick={onOpenCandidateApproval}
          className="w-full py-2.5 bg-primary/10 hover:bg-primary/15 text-primary border border-primary/20 rounded-sm font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-file-check-line text-sm text-primary" />{$ui("Candidate Approval Form")}</button>
      )}

      {/* Offer Progression Direct Action Buttons */}
      {!activeOffer && currentStage === "salary_negotiation" && onOpenSalaryProposal && (
        <button
          type="button"
          onClick={onOpenSalaryProposal}
          className="w-full py-2.5 bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-mail-send-line text-sm text-violet-600" />{$ui("Create Salary Proposal")}</button>
      )}

      {activeOffer && (
        <OfferWorkflowActions
          activeOffer={activeOffer}
          isCurrentScopeHr={isCurrentScopeHr}
          onOpenOfferWorkflow={onOpenOfferWorkflow}
          onExportPdf={onExportPdf}
        />
      )}

      {/* Show "Mark as Hired" only if not yet hired */}
      {!isHired && (
        <button
          type="button"
          onClick={() => onUpdateStage("hired")}
          className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-check-line text-sm" />{$ui("Mark as Hired")}</button>
      )}

      {/* Always keep "Reject Applicant" button (or Reopen if currently rejected) */}
      {isRejected ? (
        <button
          type="button"
          onClick={() => onUpdateStage("screening")}
          className="w-full py-2.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-restart-line text-sm" />{$ui("Reopen Application")}</button>
      ) : (
        <button
          type="button"
          onClick={() => onUpdateStage("rejected")}
          className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-close-circle-line text-sm" />{$ui("Reject Applicant")}</button>
      )}

      {/* Always keep "Move to Recycle Bin" (Delete) */}
      <button
        type="button"
        onClick={onDelete}
        className="w-full pt-2 text-center text-xs text-muted-foreground hover:text-rose-600 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <i className="ri-delete-bin-line text-xs" />{$ui("Move to Recycle Bin")}</button>
    </div>
  );
});
