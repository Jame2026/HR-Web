import { memo } from "react";
import type { OfferLetter } from "../../types";
import type { WorkflowModalType } from "../../hooks/useOfferLetters";
import type { getOfferSignatories } from "../../services/offerLetterService";
import { HrDivisionSwitchCallout } from "./HrDivisionSwitchCallout";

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
  return (
    <div className="flex items-center gap-2 shrink-0 flex-wrap">
      {!offer && (
        <button
          type="button"
          onClick={onOpenCreateProposal}
          className="px-5 py-2.5 bg-[#253C7D] hover:bg-[#1E3064] text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
        >
          <i className="ri-add-line text-sm" />
          Create Salary Proposal
        </button>
      )}

      {/* Step 2: BU CEO Approval */}
      {offer &&
        (offer.status === "pending_bu_ceo" ||
          (offer.status === "salary_proposal" && sigs?.bu_ceo.status !== "approved")) &&
        (!isCurrentScopeHr || isSuperAdmin ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "bu_ceo_approval")}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold shadow-sm transition-colors cursor-pointer flex items-center gap-2 animate-pulse"
            title={`Approve salary proposal as CEO of ${offer.business_unit || "BU"}`}
          >
            <i className="ri-user-star-line text-sm" />
            BU CEO Approve Proposal
          </button>
        ) : (
          <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-xl flex items-center gap-2.5 text-xs text-blue-950">
            <i className="ri-time-line text-blue-600 shrink-0 text-base" />
            <span>
              Awaiting BU CEO sign-off in <strong>{offer.business_unit || "Business Unit"}</strong> before crossing to HR Division.
            </span>
          </div>
        ))}

      {/* Step 3: HR Manager Review */}
      {offer &&
        (offer.status === "pending_hr_manager" ||
          offer.status === "draft_letter" ||
          offer.status === "hr_review") &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "hr_manager_approval")}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-shield-check-line text-sm" />
            HR Manager Review &amp; Approve
          </button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-send-plane-2-line"
            theme="indigo"
            message={
              <>
                Proposal approved by BU CEO. Forwarded to <strong>HR Division</strong> for HR Manager Review.
              </>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 4: HR Admin Director */}
      {offer &&
        offer.status === "pending_hr_director" &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "hr_director_approval")}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-shield-user-line text-sm" />
            HR Admin Director Authorize
          </button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-time-line"
            theme="slate"
            message={
              <>
                Awaiting <strong>HR Admin Director Authorization</strong> in HR Division.
              </>
            }
            canSwitchToHr={canSwitchToHr}
            onSwitchToHr={handleSwitchToHr}
          />
        ))}

      {/* Step 5: Chairwoman Supreme Sign-off */}
      {offer &&
        (offer.status === "pending_chairwoman" ||
          offer.status === "management_approval") &&
        (isCurrentScopeHr ? (
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "chairwoman_approval")}
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-vip-crown-line text-sm" />
            Chairwoman Supreme Authorization
          </button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-vip-crown-line"
            theme="amber"
            message={
              <>
                Awaiting <strong>Chairwoman Supreme Authorization</strong> in HR Division.
              </>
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
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-mail-send-line text-sm" />
            Issue Official Offer Letter
          </button>
        ) : (
          <HrDivisionSwitchCallout
            icon="ri-checkbox-circle-line"
            theme="emerald"
            message={
              <>
                Fully authorized by Chairwoman. Awaiting issuance by <strong>HR Division</strong>.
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
              className="px-3.5 py-2 bg-white hover:bg-gray-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              title="Export official Offer Letter as Word document"
            >
              <i className="ri-file-word-line text-sky-700 text-sm" />
              Word (.docx)
            </button>
          )}
          <button
            type="button"
            onClick={() => onExportPdf(offer)}
            className="px-3.5 py-2 bg-white hover:bg-gray-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-file-pdf-line text-red-600 text-sm" />
            View PDF
          </button>
          <button
            type="button"
            onClick={() => onOpenWorkflowModal(offer, "decision")}
            className="px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
          >
            <i className="ri-question-answer-line text-sm" />
            Record Candidate Response
          </button>
        </div>
      )}

      {/* Completed status exports */}
      {offer && ["accepted", "rejected"].includes(offer.status) && (
        <div className="flex items-center gap-2">
          {onExportWord && (
            <button
              type="button"
              onClick={() => onExportWord(offer)}
              className="px-4 py-2 bg-white hover:bg-gray-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-file-word-line text-sky-700 text-sm" />
              Download Offer Letter Word
            </button>
          )}
          <button
            type="button"
            onClick={() => onExportPdf(offer)}
            className="px-4 py-2 bg-white hover:bg-gray-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-file-pdf-line text-red-600 text-sm" />
            Download Offer Letter PDF
          </button>
        </div>
      )}
    </div>
  );
});
