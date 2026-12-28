import { CheckIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect, useCallback } from "react";
import type { Candidate, OfferLetter } from "../../types";
import type { EmploymentContract, ContractModalType } from "../../types/contractTypes";
import {
  CONTRACT_WORKFLOW_STEPS,
  isContractStepPassed,
  getContractStepAudit,
  formatContractDateTime,
} from "../../constants/contractWorkflowConfig";
import { getPortalCompletionStats } from "../../constants/documentPortalConfig";
import { fetchCandidateContract } from "../../services/contractService";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { ContractActionButtons } from "./ContractActionButtons";
import { GenerateContractModal } from "./GenerateContractModal";
import { ContractWorkflowModal } from "./ContractWorkflowModal";

interface CandidateContractLifecycleCardProps {
  candidate: Candidate;
  activeOffer: OfferLetter | null;
  actorName: string;
  isCurrentScopeHr: boolean;
  onRefreshCandidate?: () => void;
}

export const CandidateContractLifecycleCard = memo(function CandidateContractLifecycleCard({
  candidate,
  activeOffer,
  actorName,
  isCurrentScopeHr,
  onRefreshCandidate,
}: CandidateContractLifecycleCardProps) {
  const $ui = useAppUiText();
  const [contract, setContract] = useState<EmploymentContract | null>(null);
  const [isGenerateModal, setIsGenerateModal] = useState(false);
  const [workflowModal, setWorkflowModal] = useState<ContractModalType>(null);

  const { user } = useAuth();
  const { isSuperAdmin } = useBranchScope();
  const { role, isAdmin } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();

  const userRoleName = (role?.name || "").trim().toLowerCase();
  const userJobTitle = (myEmployee?.role || "").trim().toLowerCase();
  const userName = (actorName || "").trim().toLowerCase();
  const userEmail = (user?.email || "").trim().toLowerCase();

  const canApproveHrDirector = Boolean(
    isSuperAdmin || isAdmin || role?.candidate_approval_director_sign || role?.hiring_requests_hr_admin_approve ||
    /(hr\s*admin\s*director|division\s*director|hr.*director|director|head\s*of\s*hr|vp\s*hr)/i.test(userRoleName) ||
    /(hr\s*admin\s*director|division\s*director|hr.*director|director|head\s*of\s*hr|vp\s*hr)/i.test(userJobTitle) ||
    /phat\s*seign/i.test(userName) || userEmail.includes("0968293478") ||
    (myEmployee?.first_name?.toLowerCase() === "phat" && myEmployee?.last_name?.toLowerCase() === "seign")
  );

  const canAuthorizeChairwoman = Boolean(
    isSuperAdmin || isAdmin || role?.candidate_approval_chairwoman_sign || role?.hiring_requests_chairman_approve ||
    /(chairwoman|chairman|president|board|executive)/i.test(userRoleName) ||
    /(chairwoman|chairman|president|board|executive)/i.test(userJobTitle) || /phiroum/i.test(userName)
  );

  const stats = getPortalCompletionStats(candidate.documents || []);
  const isDocumentsVerified = stats.isAllComplete;

  const loadContract = useCallback(async () => {
    if (!candidate?.id) return;
    const res = await fetchCandidateContract(candidate.id);
    setContract(res);
  }, [candidate?.id]);

  useEffect(() => {
    if (!candidate?.id) return;
    void loadContract();
    const timer = window.setInterval(() => {
      void loadContract();
      onRefreshCandidate?.();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [candidate?.id, loadContract, onRefreshCandidate]);

  return (
    <div className="bg-white rounded-3xl border border-border p-6 shadow-2xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
              <i className="ri-draft-line text-lg" />
            </div>
            <h2 className="text-sm sm:text-base font-black text-foreground tracking-tight">{$ui("Contract Module")}</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-purple-50 text-purple-700 border border-purple-200">{$ui("HR Division")}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 pl-10">{$ui("Sequential 7-step governance: Generate → HR Review → HR Admin Director → Chairwoman → Issued → Signature → Completed.")}</p>
        </div>

        <div className="shrink-0">
          {!isDocumentsVerified ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1.5">
              <i className="ri-lock-line text-xs" /><span>{$ui("Pending Documents (")}{stats.verifiedRequired}/{stats.totalRequired})</span>
            </span>
          ) : contract ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
              <i className="ri-checkbox-circle-fill text-xs" /><span>{$ui("Contract #")}{contract.contract_number} ({$ui(contract.status.replace("_", " "))})</span>
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-1.5">
              <i className="ri-sparkling-fill text-xs" /><span>{$ui("Ready to Generate")}</span>
            </span>
          )}
        </div>
      </div>

      {/* Activation Gate Check */}
      {!isDocumentsVerified ? (
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <i className="ri-alert-line text-base text-amber-700 shrink-0 mt-0.5" />
          <div><strong className="font-bold">{$ui("Prerequisite Locked:")}</strong>{" "}{$ui("All")}{" "}{stats.totalRequired}{" "}{$ui("required pre-boarding documents must be verified in the Employee Document Portal before generating the employment contract. (Currently")}{" "}{stats.verifiedRequired}{" "}{$ui("of")}{" "}{stats.totalRequired}{" "}{$ui("verified).")}</div>
        </div>
      ) : (
        <>
          {/* Linkage Breadcrumb */}
          <div className="p-3 rounded-2xl bg-[#FAFBFD] border border-border flex items-center gap-2 flex-wrap text-xs text-foreground">
            <span className="font-bold text-foreground flex items-center gap-1"><i className="ri-user-3-line text-primary" />{candidate.full_name}</span>
            <i className="ri-arrow-right-s-line text-muted-foreground" /><span className="font-semibold text-foreground">{candidate.job_postings?.title || $ui("Position")}</span>
            <i className="ri-arrow-right-s-line text-muted-foreground" /><span className="text-foreground">{candidate.job_postings?.branches?.name || $ui("HQ")}</span>
            <i className="ri-arrow-right-s-line text-muted-foreground" /><span className="text-foreground">{activeOffer?.offer_reference || $ui("Accepted Offer")}</span>
            <i className="ri-arrow-right-s-line text-muted-foreground" /><span className="font-bold text-purple-700">{contract?.contract_number || $ui("Contract Draft")}</span>
          </div>

          {/* 7-Step Visual Stepper with Full Stakeholder Timestamps */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {CONTRACT_WORKFLOW_STEPS.map((step, idx) => {
              const isPassed = contract && isContractStepPassed(contract.status, step.stage);
              const isCurrent = contract && contract.status === step.stage;
              const audit = getContractStepAudit(contract, step.stage);
              return (
                <div
                  key={step.stage}
                  className={`p-2 rounded-2xl border text-center transition-all ${
                    isCurrent ? "bg-purple-50/90 border-purple-300 shadow-2xs" : isPassed ? "bg-emerald-50/60 border-emerald-200 text-emerald-800" : "bg-muted border-border text-muted-foreground"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <span className="text-[10px] font-extrabold">{idx + 1}.</span>
                    <i className={`${step.icon} text-xs`} />
                  </div>
                  <p className="text-[11px] font-bold truncate">{step.shortLabel}</p>
                  <span className="text-[8.5px] block text-muted-foreground truncate">{step.responsible}</span>

                  {audit.timestamp ? (
                    <div className="mt-1.5 pt-1 border-t border-emerald-200/80 text-[8.5px] leading-tight text-left">
                      <div className="font-bold text-emerald-900 truncate" title={audit.actor || ""}>
                        <CheckIcon className="size-4 shrink-0 inline-block align-text-bottom mr-1" aria-hidden="true" />{audit.actor || $ui("Actioned")}
                      </div>
                      <div className="text-[7.5px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-0.5">
                        <i className="ri-time-line text-[7.5px] shrink-0" />
                        <span className="truncate">{formatContractDateTime(audit.timestamp)}</span>
                      </div>
                    </div>
                  ) : isCurrent ? (
                    <div className="mt-1.5 pt-1 border-t border-purple-200 text-[8.5px] leading-tight text-left">
                      <div className="font-bold text-purple-900">{$ui("In Progress")}</div>
                      <div className="text-[8px] text-purple-600 mt-0.5">{$ui("Awaiting Action")}</div>
                    </div>
                  ) : (
                    <div className="mt-1.5 pt-1 border-t border-border text-[8.5px] leading-tight text-left">
                      <span className="text-[8px] text-muted-foreground">{$ui("Pending")}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action Row */}
          <div className="pt-2 border-t border-border flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-muted-foreground">
              {contract ? (
                <span>{$ui("Salary:")}{" "}<strong className="text-foreground">${contract.monthly_salary} {contract.currency}</strong>{" "}{$ui("• Start:")}{" "}<strong className="text-foreground">{contract.start_date}</strong></span>
              ) : (
                <span>{$ui("Draft contract from accepted offer terms.")}</span>
              )}
            </div>

            <ContractActionButtons
              contract={contract}
              isCurrentScopeHr={isCurrentScopeHr}
              canApproveHrDirector={canApproveHrDirector}
              canAuthorizeChairwoman={canAuthorizeChairwoman}
              onOpenGenerate={() => setIsGenerateModal(true)}
              onOpenWorkflow={setWorkflowModal}
            />
          </div>
        </>
      )}

      {/* Modals */}
      <GenerateContractModal
        isOpen={isGenerateModal} candidate={candidate} offer={activeOffer} actorName={actorName}
        onClose={() => setIsGenerateModal(false)}
        onContractCreated={() => { loadContract(); onRefreshCandidate?.(); }}
      />

      {contract && (
        <ContractWorkflowModal
          type={workflowModal} contract={contract} actorName={actorName}
          canApproveHrDirector={canApproveHrDirector} canAuthorizeChairwoman={canAuthorizeChairwoman}
          onClose={() => setWorkflowModal(null)}
          onActionComplete={() => { loadContract(); onRefreshCandidate?.(); }}
        />
      )}
    </div>
  );
});
