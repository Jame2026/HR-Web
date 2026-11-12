import { memo } from "react";
import type { OfferLetter } from "../../types";
import type { WorkflowModalType } from "../../hooks/useOfferLetters";
import type { getOfferSignatories } from "../../services/offerLetterService";
import { OfferStepGuidance } from "./OfferStepGuidance";
import { OfferActionButtons } from "./OfferActionButtons";

interface OfferCurrentActionCalloutProps {
  offer: OfferLetter | null;
  currentStepNumber: number;
  sigs: ReturnType<typeof getOfferSignatories> | null;
  isCurrentScopeHr: boolean;
  canSwitchToHr: boolean;
  handleSwitchToHr: () => void;
  isSuperAdmin: boolean;
  onOpenCreateProposal: () => void;
  onOpenWorkflowModal: (offer: OfferLetter, type: WorkflowModalType) => void;
  onExportPdf: (offer: OfferLetter) => void;
  onExportWord?: (offer: OfferLetter) => void;
}

export const OfferCurrentActionCallout = memo(function OfferCurrentActionCallout({
  offer,
  currentStepNumber,
  sigs,
  isCurrentScopeHr,
  canSwitchToHr,
  handleSwitchToHr,
  isSuperAdmin,
  onOpenCreateProposal,
  onOpenWorkflowModal,
  onExportPdf,
  onExportWord,
}: OfferCurrentActionCalloutProps) {
  return (
    <div className="mt-5 p-4 bg-gradient-to-r from-slate-50 via-blue-50/40 to-slate-50 rounded-2xl border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <OfferStepGuidance
        offer={offer}
        currentStepNumber={currentStepNumber}
        sigs={sigs}
      />
      <OfferActionButtons
        offer={offer}
        sigs={sigs}
        isCurrentScopeHr={isCurrentScopeHr}
        canSwitchToHr={canSwitchToHr}
        handleSwitchToHr={handleSwitchToHr}
        isSuperAdmin={isSuperAdmin}
        onOpenCreateProposal={onOpenCreateProposal}
        onOpenWorkflowModal={onOpenWorkflowModal}
        onExportPdf={onExportPdf}
        onExportWord={onExportWord}
      />
    </div>
  );
});
