import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OfferLetter } from "../../types";
import type { WorkflowModalType } from "../../hooks/useOfferLetters";
import type { getOfferSignatories } from "../../services/offerLetterService";
import { HrDivisionSwitchCallout } from "./HrDivisionSwitchCallout";
import { isInApprovalFlow } from "../../services/offers/offerFlow";
import { OfferFlowActions } from "../offers/OfferFlowActions";

interface OfferActionButtonsProps {
  offer: OfferLetter | null;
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

export const OfferActionButtons = memo(function OfferActionButtons({
  offer,
  sigs,
  isCurrentScopeHr,
  canSwitchToHr,
  handleSwitchToHr,
  isSuperAdmin,
  onOpenCreateProposal,
  onOpenWorkflowModal,
  onExportPdf,
  onExportWord,
}: OfferActionButtonsProps) {
  const $ui = useAppUiText();
  const inFlow = Boolean(offer && isInApprovalFlow(offer));
  // The fixed approval steps are hidden while an approval flow handles the offer.
  const fixedStep = inFlow ? "" : offer?.status;
  return (
    <div className="flex items-center gap-2 shrink-0 flex-wrap">
      {offer && inFlow && <OfferFlowActions offer={offer} />}

      {!offer && (
        <button
          type="button"
          onClick={onOpenCreateProposal}
          className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
        >
          <i className="ri-add-line text-sm" />{$ui("Create Salary Proposal")}</button>
      )}

      {/* Step 2: BU CEO Approval */}
      {offer &&
        (fixedStep === "pending_bu_ceo" ||
          (fixedStep === "salary_proposal" && sigs?.bu_ceo.status !== "approved")) &&
        (!isCurrentScopeHr || isSuperAdmin ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "bu_ceo_approval")}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm text-xs font-extrabold shadow-sm transition-colors cursor-pointer flex items-center gap-2 animate-pulse"
            title={$ui("Approve salary proposal as CEO of {{value0}}", { value0: (offer.business_unit || "BU") })}
          >
            <i className="ri-user-star-line text-sm" />{$ui("BU CEO Approve Proposal")}</button>
        ) : (
          <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-sm flex items-center gap-2.5 text-xs text-blue-950">
            <i className="ri-time-line text-blue-600 shrink-0 text-base" />
            <span>{$ui("Awaiting BU CEO sign-off in")}<strong>{offer.business_unit || $ui("Business Unit")}</strong>{$ui("before crossing to HR Division.")}</span>
          </div>
        ))}

      {/* Step 3: HR Manager Review */}
      {offer &&
        (fixedStep === "pending_hr_manager" ||
          fixedStep === "draft_letter" ||
          fixedStep === "hr_review") &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "hr_manager_approval")}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-shield-check-line text-sm" />{$ui("HR Manager Review & Approve")}</button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-send-plane-2-line"
            theme="indigo"
            message={
              <>{$ui("Proposal approved by BU CEO. Forwarded to")}<strong>{$ui("HR Division")}</strong>{$ui("for HR Manager Review.")}</>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 4: HR Admin Director */}
      {offer &&
        fixedStep === "pending_hr_director" &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "hr_director_approval")}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-shield-user-line text-sm" />{$ui("HR Admin Director Authorize")}</button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-time-line"
            theme="slate"
            message={
              <>{$ui("Awaiting")}<strong>{$ui("HR Admin Director Authorization")}</strong>{$ui("in HR Division.")}</>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 5: Chairwoman Supreme Sign-off */}
      {offer &&
        (fixedStep === "pending_chairwoman" ||
          fixedStep === "management_approval") &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "chairwoman_approval")}
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-vip-crown-line text-sm" />{$ui("Chairwoman Supreme Authorization")}</button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-vip-crown-line"
            theme="amber"
            message={
              <>{$ui("Awaiting")}<strong>{$ui("Chairwoman Supreme Authorization")}</strong>{$ui("in HR Division.")}</>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 6: Issue Official Offer */}
      {offer &&
        (offer.status === "approved" || offer.status === "salary_approved") &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "issue_offer")}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-mail-send-line text-sm" />{$ui("Issue Official Offer Letter")}</button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-checkbox-circle-line"
            theme="emerald"
            message={
              <>{$ui("Fully authorized by Chairwoman. Awaiting issuance by")}<strong>{$ui("HR Division")}</strong>.
              </>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 7: Decision */}
      {offer && offer.status === "issued" && (
        <div className="flex items-center gap-2">
          {onExportWord && (
            <button
              type="button"
              onClick={() => onExportWord(offer)}
              className="px-3.5 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-sm text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              title={$ui("Export official Offer Letter as Word document")}
            >
              <i className="ri-file-word-line text-sky-700 text-sm" />{$ui("Word (.docx)")}</button>
          )}
          <button
            type="button"
            onClick={() => onExportPdf(offer)}
            className="px-3.5 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-sm text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-file-pdf-line text-red-600 text-sm" />{$ui("View PDF")}</button>
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "decision")}
            className="px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-question-answer-line text-sm" />{$ui("Record Candidate Response")}</button>
        </div>
      )}

      {/* Completed status exports */}
      {offer && ["accepted", "rejected"].includes(offer.status) && (
        <div className="flex items-center gap-2">
          {onExportWord && (
            <button
              type="button"
              onClick={() => onExportWord(offer)}
              className="px-4 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-sm text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-file-word-line text-sky-700 text-sm" />{$ui("Download Offer Letter Word")}</button>
          )}
          <button
            type="button"
            onClick={() => onExportPdf(offer)}
            className="px-4 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-sm text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-file-pdf-line text-red-600 text-sm" />{$ui("Download Offer Letter PDF")}</button>
        </div>
      )}
    </div>
  );
});
