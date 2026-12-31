import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OfferLetter } from "../../types";
import type { WorkflowModalType } from "../../hooks/useOfferLetters";
import { isInApprovalFlow } from "../../services/offers/offerFlow";
import { OfferFlowActions } from "../offers/OfferFlowActions";

interface OfferWorkflowActionsProps {
  activeOffer: OfferLetter;
  isCurrentScopeHr: boolean;
  onOpenOfferWorkflow?: (type: WorkflowModalType) => void;
  onExportPdf?: (offer: OfferLetter) => void;
}

export const OfferWorkflowActions = memo(function OfferWorkflowActions({
  activeOffer,
  isCurrentScopeHr,
  onOpenOfferWorkflow,
  onExportPdf,
}: OfferWorkflowActionsProps) {
  const $ui = useAppUiText();
  const inFlow = isInApprovalFlow(activeOffer);
  // The fixed approval steps are hidden while an approval flow handles the offer.
  const fixedStep = inFlow ? "" : activeOffer.status;
  return (
    <div className="space-y-2 pt-1 border-t border-border">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground font-bold uppercase">
        <span>{$ui("Offer Lifecycle")}</span>
        <span className="font-mono text-primary">{activeOffer.offer_number}</span>
      </div>

      {inFlow && <OfferFlowActions offer={activeOffer} />}

      {/* Step 2: BU CEO Approval (Actionable in BU) */}
      {(fixedStep === "pending_bu_ceo" ||
        (fixedStep === "salary_proposal" &&
          (!activeOffer.signatories || activeOffer.signatories.bu_ceo.status !== "approved"))) &&
        onOpenOfferWorkflow && (
          <button
            type="button"
            onClick={() => onOpenOfferWorkflow("bu_ceo_approval")}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            title={$ui("Approve salary proposal as CEO of {{value0}}", { value0: (activeOffer.business_unit || "BU") })}
          >
            <i className="ri-user-star-line text-sm" />{$ui("BU CEO Approve Proposal")}</button>
        )}

      {/* Step 3: HR Manager Review (Gated to HR Division) */}
      {(fixedStep === "pending_hr_manager" ||
        fixedStep === "draft_letter" ||
        fixedStep === "hr_review") &&
        onOpenOfferWorkflow &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenOfferWorkflow("hr_manager_approval")}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-shield-check-line text-sm" />{$ui("HR Manager Review & Approve")}</button>
        ) : (
          <div className="p-2.5 rounded-sm bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
            <i className="ri-send-plane-2-line text-indigo-600 shrink-0" />
            <span>{$ui("Sent to HR Division for Review")}</span>
          </div>
        ))}

      {/* Step 4: HR Admin Director Authorization */}
      {fixedStep === "pending_hr_director" &&
        onOpenOfferWorkflow &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenOfferWorkflow("hr_director_approval")}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-shield-user-line text-sm" />{$ui("HR Director Authorize")}</button>
        ) : (
          <div className="p-2.5 rounded-sm bg-muted border border-border text-[11px] font-semibold text-foreground flex items-center gap-2">
            <i className="ri-time-line text-foreground shrink-0" />
            <span>{$ui("In HR Director Authorization")}</span>
          </div>
        ))}

      {/* Step 5: Chairwoman Supreme Sign-Off */}
      {(fixedStep === "pending_chairwoman" || fixedStep === "management_approval") &&
        onOpenOfferWorkflow &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenOfferWorkflow("chairwoman_approval")}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-vip-crown-line text-sm" />{$ui("Chairwoman Supreme Sign-Off")}</button>
        ) : (
          <div className="p-2.5 rounded-sm bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex items-center gap-2">
            <i className="ri-vip-crown-line text-amber-600 shrink-0" />
            <span>{$ui("In Chairwoman Authorization")}</span>
          </div>
        ))}

      {/* Step 6: Issue Offer */}
      {(activeOffer.status === "approved" || activeOffer.status === "salary_approved") &&
        onOpenOfferWorkflow &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenOfferWorkflow("issue_offer")}
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-mail-send-line text-sm" />{$ui("Issue Official Offer")}</button>
        ) : (
          <div className="p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900 flex items-center gap-2">
            <i className="ri-checkbox-circle-line text-emerald-600 shrink-0" />
            <span>{$ui("Authorized &middot; Ready for HR Issuance")}</span>
          </div>
        ))}

      {/* Step 7: Candidate Decision */}
      {activeOffer.status === "issued" && onOpenOfferWorkflow && (
        <button
          type="button"
          onClick={() => onOpenOfferWorkflow("decision")}
          className="w-full py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-question-answer-line text-sm" />{$ui("Record Candidate Decision")}</button>
      )}

      {/* View / Download PDF if offer letter exists */}
      {["approved", "issued", "accepted", "rejected"].includes(activeOffer.status) && onExportPdf && (
        <button
          type="button"
          onClick={() => onExportPdf(activeOffer)}
          className="w-full py-2 bg-muted hover:bg-slate-200 text-foreground rounded-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <i className="ri-file-pdf-line text-sm text-red-600" />{$ui("Download Offer PDF")}</button>
      )}
    </div>
  );
});
