import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import type { EmploymentContract, ContractModalType } from "../../types/contractTypes";
import {
  endorseHrReview,
  approveByHrDirector,
  authorizeByChairwoman,
  issueContract,
  recordContractSignature,
} from "../../services/contractService";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";

interface ContractWorkflowModalProps {
  type: ContractModalType;
  contract: EmploymentContract;
  actorName: string;
  canApproveHrDirector?: boolean;
  canAuthorizeChairwoman?: boolean;
  onClose: () => void;
  onActionComplete: () => void;
}

export function ContractWorkflowModal({
  type,
  contract,
  actorName,
  canApproveHrDirector = false,
  canAuthorizeChairwoman = false,
  onClose,
  onActionComplete,
}: ContractWorkflowModalProps) {
  const $ui = useAppUiText();
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signedFile, setSignedFile] = useState<File | null>(null);

  if (!type) return null;

  const isHrReview = type === "hr_review";
  const isHrDirector = type === "hr_director_approval";
  const isChairwoman = type === "chairwoman_approval";
  const isIssue = type === "issue_contract";
  const isSign = type === "sign_contract";

  const isForbidden =
    (isHrDirector && !canApproveHrDirector) || (isChairwoman && !canAuthorizeChairwoman);

  const title = isHrReview
    ? "Endorse HR Review"
    : isHrDirector
    ? "HR Admin Director Approval"
    : isChairwoman
    ? "Chairwoman Approval"
    : isIssue
    ? "Issue Employment Contract"
    : "Record Contract Countersignature";

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isForbidden) {
      toast(appUiText("Access Restricted"), appUiText("You do not have permission to execute this approval step."), "error");
      return;
    }
    setSubmitting(true);
    try {
      if (isHrReview) {
        await endorseHrReview(contract.id, actorName, notes);
        toast(appUiText("HR Review Endorsed"), appUiText("Contract advanced to HR Admin Director Approval."), "success");
      } else if (isHrDirector) {
        await approveByHrDirector(contract.id, actorName, notes);
        toast(appUiText("HR Admin Director Approved"), appUiText("Contract advanced to Chairwoman Approval."), "success");
      } else if (isChairwoman) {
        await authorizeByChairwoman(contract.id, actorName, notes);
        toast(appUiText("Chairwoman Authorized"), appUiText("Contract ready for official issuance."), "success");
      } else if (isIssue) {
        await issueContract(contract.id, actorName);
        toast(appUiText("Contract Issued"), appUiText("Contract sent to candidate for signature."), "success");
      } else if (isSign) {
        let signedUrl: string | undefined;
        if (signedFile) {
          const s3Item = await uploadFileToS3(signedFile, { purpose: "candidate", ownerId: contract.candidate_id || null });
          signedUrl = s3Item.url;
        }
        await recordContractSignature(contract.id, signedUrl);
        toast(appUiText("Contract Completed"), appUiText("Contract signed, verified, and archived in AWS S3."), "success");
      }
      onActionComplete();
      onClose();
    } catch (err: any) {
      toast(appUiText("Action Failed"), err.message || appUiText("Could not complete workflow action"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-border animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h3 className="font-bold text-sm text-foreground">{title}</h3>
            <p className="text-[11px] text-muted-foreground">{$ui("Contract #")}{contract.contract_number} • {contract.candidate_name}</p>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {isSign && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block">{$ui("Attach Countersigned Contract PDF (AWS S3)")}</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setSignedFile(e.target.files?.[0] || null)}
                className="w-full text-xs p-2 rounded-xl border border-border"
              />
              <p className="text-[10px] text-muted-foreground">{$ui("Upload the dual-signed PDF with candidate & company signature.")}</p>
            </div>
          )}

          {!isIssue && !isSign && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block">{$ui("Reviewer Notes / Feedback (Optional)")}</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={$ui("Enter approval comments, compliance notes, or terms verification...")}
                className="w-full text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {isIssue && (
            <p className="text-xs text-foreground bg-teal-50 p-3 rounded-2xl border border-teal-200 text-teal-800">{$ui("Issuing this contract will mark it ready for candidate review and countersignature.")}</p>
          )}

          {isForbidden && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-center gap-2">
              <i className="ri-error-warning-line text-base text-rose-600 shrink-0" />
              <span>
                {isHrDirector
                  ? $ui("Access Restricted: Only users with the HR Director role can approve this stage.")
                  : $ui("Access Restricted: Only the Chairwoman can authorize this stage.")}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent rounded-xl cursor-pointer">{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || isForbidden}
              className="px-4 py-1.5 text-xs font-bold text-primary-foreground bg-primary hover:bg-[#1E3066] rounded-xl cursor-pointer shadow-2xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-check-line" />}
              <span>{$ui("Confirm & Proceed")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
