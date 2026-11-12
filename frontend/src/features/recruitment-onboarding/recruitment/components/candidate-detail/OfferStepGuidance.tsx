import { memo } from "react";
import type { OfferLetter } from "../../types";
import type { getOfferSignatories } from "../../services/offerLetterService";

interface OfferStepGuidanceProps {
  offer: OfferLetter | null;
  currentStepNumber: number;
  sigs: ReturnType<typeof getOfferSignatories> | null;
}

export const OfferStepGuidance = memo(function OfferStepGuidance({
  offer,
  currentStepNumber,
  sigs,
}: OfferStepGuidanceProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <span className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-1.5">
          <i className="ri-flashlight-line text-amber-500" />
          Current Actionable Step
        </span>
        <span className="text-xs font-semibold text-slate-600">
          (Step {Math.min(currentStepNumber, 7)} of 7)
        </span>
      </div>

      {/* Step 1 guidance: Proposal */}
      {!offer && (
        <p className="text-xs text-slate-600">
          Candidate is ready for compensation proposal. Submit the salary proposal with base compensation and allowances.
        </p>
      )}

      {/* Step 2 guidance: BU CEO Approval */}
      {offer &&
        (offer.status === "pending_bu_ceo" ||
          (offer.status === "salary_proposal" && sigs?.bu_ceo.status !== "approved")) && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-100 text-blue-900 border border-blue-200">
                Step 2: BU CEO Approval
              </span>
              <span className="text-xs text-blue-950 font-bold">
                Awaiting {offer.business_unit || "BU"} CEO Sign-off
              </span>
            </div>
            <p className="text-xs text-blue-900 font-medium leading-relaxed">
              The salary proposal must be approved by the{" "}
              <strong>BU CEO / Division Director</strong> for{" "}
              {offer.business_unit || "this BU"} before proceeding to the HR Division.
            </p>
          </div>
        )}

      {/* Step 3 guidance: HR Manager Review */}
      {offer &&
        (offer.status === "pending_hr_manager" ||
          offer.status === "draft_letter" ||
          offer.status === "hr_review") && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 text-indigo-900 border border-indigo-200">
                Step 3: HR Manager Review
              </span>
              <span className="text-xs text-indigo-950 font-bold">
                HR Division Reviewing Form
              </span>
            </div>
            <p className="text-xs text-slate-700 font-medium leading-relaxed">
              BU CEO has approved. The offer letter has moved across to the{" "}
              <strong>HR Division</strong> for compliance review and HR Manager endorsement.
            </p>
          </div>
        )}

      {/* Step 4 guidance: HR Admin Director */}
      {offer && offer.status === "pending_hr_director" && (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-900 border border-slate-200">
              Step 4: HR Admin Director
            </span>
            <span className="text-xs text-slate-950 font-bold">
              Executive HR Authorization
            </span>
          </div>
          <p className="text-xs text-slate-700 font-medium leading-relaxed">
            Endorsed by HR Manager. Awaiting executive sign-off from the{" "}
            <strong>HR Admin Director</strong> in the HR Division.
          </p>
        </div>
      )}

      {/* Step 5 guidance: Chairwoman Supreme Authorization */}
      {offer &&
        (offer.status === "pending_chairwoman" ||
          offer.status === "management_approval") && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200">
                Step 5: Chairwoman
              </span>
              <span className="text-xs text-amber-950 font-bold">
                Supreme Corporate Authorization
              </span>
            </div>
            <p className="text-xs text-slate-700 font-medium leading-relaxed">
              Approved by BU CEO, HR Manager, and HR Admin Director. Awaiting final supreme
              corporate authorization by the <strong>Chairwoman</strong>.
            </p>
          </div>
        )}

      {/* Step 6 guidance: Ready to Issue */}
      {offer &&
        (offer.status === "approved" || offer.status === "salary_approved") && (
          <p className="text-xs text-slate-700 font-medium">
            Fully authorized by the Chairwoman! Set the offer validity deadline to issue the
            official offer letter PDF to {offer.candidate_name}.
          </p>
        )}

      {/* Step 7 guidance: Awaiting Response */}
      {offer && offer.status === "issued" && (
        <p className="text-xs text-slate-700 font-medium">
          Official offer letter has been issued (Expires: {offer.expiry_date || "in 7 days"}).
          Record the candidate&apos;s acceptance or decline.
        </p>
      )}

      {/* Completed */}
      {offer && offer.status === "accepted" && (
        <p className="text-xs text-emerald-800 font-bold flex items-center gap-1.5">
          <i className="ri-checkbox-circle-fill text-emerald-600" />
          Candidate accepted the employment offer! Target joining date confirmed:{" "}
          {offer.target_start_date || "Confirmed"}.
        </p>
      )}

      {offer && offer.status === "rejected" && (
        <p className="text-xs text-rose-800 font-bold flex items-center gap-1.5">
          <i className="ri-close-circle-fill text-rose-600" />
          Candidate declined the offer (Reason: {offer.rejection_reason || "Not specified"}).
        </p>
      )}
    </div>
  );
});
