import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import type { OfferLetter } from "../types";
import { toast } from "@/components/Toast";
import {
  executeApproveSalary,
  executeGenerateDraft,
  executeEndorseHrReview,
  executeApproveManagement,
  executeApproveBuCeo,
  executeApproveHrManager,
  executeApproveHrDirector,
  executeAuthorizeChairwoman,
  executeIssueOffer,
  executeRecordCandidateDecision,
  executeSoftDeleteOffer,
} from "../utils/offerLetterApprovalActions";
import type { WorkflowModalType } from "./useOfferLetters";

interface UseOfferLetterWorkflowParams {
  currentUserName: string;
  setOffers: React.Dispatch<React.SetStateAction<OfferLetter[]>>;
  closeWorkflowModal: () => void;
  openWorkflowModal: (offer: OfferLetter, type: WorkflowModalType) => void;
  isCurrentScopeHr: boolean;
  onCandidateStageUpdated?: () => void;
}

export function useOfferLetterWorkflow({
  currentUserName,
  setOffers,
  closeWorkflowModal,
  openWorkflowModal,
  isCurrentScopeHr,
  onCandidateStageUpdated,
}: UseOfferLetterWorkflowParams) {
  const handleApproveSalary = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeApproveSalary(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("Salary Package Approved"), appUiText("Approved proposal for {{value0}}. Ready to generate letter draft.", { value0: (offer.candidate_name) }), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to approve salary proposal."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleGenerateDraft = useCallback(async (offer: OfferLetter) => {
    try {
      const updated = await executeGenerateDraft(offer);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (isCurrentScopeHr) {
        openWorkflowModal(updated, "hr_review");
        toast(appUiText("Offer Letter Generated"), appUiText("Compiled directly from candidate and requisition records. Opening HR Manager Review..."), "success");
      } else {
        closeWorkflowModal();
        toast(appUiText("Sent to HR Division"), appUiText("Offer Letter draft generated and forwarded to HR Division for review. Your BU action is complete."), "success");
      }
    } catch {
      toast(appUiText("Error"), appUiText("Failed to generate offer letter draft."), "error");
    }
  }, [openWorkflowModal, closeWorkflowModal, isCurrentScopeHr, setOffers]);

  const handleEndorseHrReview = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeEndorseHrReview(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("HR Review Endorsed"), appUiText("Offer letter endorsed and forwarded for final management approval."), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to endorse HR review."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleApproveManagement = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeApproveManagement(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("Offer Fully Approved"), appUiText("Management sign-off completed. Offer is authorized to be issued."), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to approve offer letter."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleApproveBuCeo = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeApproveBuCeo(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("Approved by BU CEO"), appUiText("Proposal for {{value0}} approved by BU CEO and forwarded to HR Division.", { value0: (offer.candidate_name) }), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to approve salary proposal as BU CEO."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleApproveHrManager = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeApproveHrManager(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("HR Manager Approved"), appUiText("Offer review endorsed. Forwarded to HR Admin Director for authorization."), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to complete HR Manager review."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleApproveHrDirector = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeApproveHrDirector(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("HR Admin Director Authorized"), appUiText("Offer authorized. Forwarded to Chairwoman for supreme sign-off."), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to authorize offer as HR Admin Director."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleAuthorizeChairwoman = useCallback(async (offer: OfferLetter, notes?: string) => {
    try {
      const updated = await executeAuthorizeChairwoman(offer, currentUserName, notes);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      toast(appUiText("Offer Fully Authorized"), appUiText("Chairwoman supreme sign-off granted. Offer is authorized to be issued."), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to authorize offer as Chairwoman."), "error");
    }
  }, [currentUserName, closeWorkflowModal, setOffers]);

  const handleIssueOffer = useCallback(async (offer: OfferLetter, expiryDate?: string) => {
    try {
      const updated = await executeIssueOffer(offer, currentUserName, expiryDate);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      if (onCandidateStageUpdated) onCandidateStageUpdated();
      toast(appUiText("Offer Officially Issued"), appUiText("Offer has been issued to {{value0}}. Candidate pipeline stage updated to Offer.", { value0: (offer.candidate_name) }), "success");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to issue offer letter."), "error");
    }
  }, [currentUserName, closeWorkflowModal, onCandidateStageUpdated, setOffers]);

  const handleRecordDecision = useCallback(async (
    offer: OfferLetter,
    decision: "accepted" | "rejected",
    notes?: string,
    rejectionReason?: string,
    signedDoc?: { name: string; url: string; size?: number; type?: string }
  ) => {
    try {
      const updated = await executeRecordCandidateDecision(offer, decision, notes, rejectionReason, signedDoc);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      closeWorkflowModal();
      if (onCandidateStageUpdated) onCandidateStageUpdated();
      toast(
        decision === "accepted" ? appUiText("Offer Accepted!") : appUiText("Offer Declined"),
        decision === "accepted"
          ? appUiText("{{value0}} accepted the offer! Stage updated to Accepted.", { value0: (offer.candidate_name) })
          : appUiText("Offer marked as rejected with reason: {{value0}}.", { value0: (rejectionReason || "None") }),
        decision === "accepted" ? "success" : "info"
      );
    } catch {
      toast(appUiText("Error"), appUiText("Failed to record candidate decision."), "error");
    }
  }, [closeWorkflowModal, onCandidateStageUpdated, setOffers]);

  const handleDeleteOffer = useCallback(async (offer: OfferLetter) => {
    const confirmed = await confirmAction(
      appUiText("Are you sure you want to delete offer {{value0}} for {{value1}}? It will be moved to the Recycle Bin and can be restored anytime.", { value0: (offer.offer_number), value1: (offer.candidate_name) })
    );
    if (!confirmed) return;
    try {
      await executeSoftDeleteOffer(offer.id, currentUserName);
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      toast(appUiText("Moved to Recycle Bin"), appUiText("Offer {{value0}} has been moved to the Recycle Bin.", { value0: (offer.offer_number) }), "info");
    } catch {
      toast(appUiText("Error"), appUiText("Failed to delete offer letter."), "error");
    }
  }, [currentUserName, setOffers]);

  return {
    handleApproveSalary,
    handleGenerateDraft,
    handleEndorseHrReview,
    handleApproveManagement,
    handleApproveBuCeo,
    handleApproveHrManager,
    handleApproveHrDirector,
    handleAuthorizeChairwoman,
    handleIssueOffer,
    handleRecordDecision,
    handleDeleteOffer,
  };
}
