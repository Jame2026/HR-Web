import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useCallback } from "react";
import type { Candidate, Interview, OfferLetter } from "../../types";
import { STAGE_TIMELINE_ORDER } from "../../constants";
import { STAGE_EVIDENCE_RULES } from "../../constants/evidenceConfig";
import { resolveOfferForDocument, openOfferDocumentPreview, isOfferDocument } from "../../utils/candidateDocumentUtils";
import { EvidenceStageItem } from "./EvidenceStageItem";

interface CandidateEvidenceCardProps {
  candidate: Candidate;
  interviews: Interview[];
  uploading?: boolean;
  onUploadStageEvidence: (stageKey: string, file: File) => Promise<void>;
  onOpenFeedbackModal?: (interview: Interview) => void;
  onOpenEvaluationForm?: (stageKey: string) => void;
  onScheduleStageInterview?: (stageKey: string) => void;
  onUpdateStage?: (stage: string) => void;
  onOpenCandidateApproval?: () => void;
  onOpenSalaryProposal?: () => void;
  activeOffer?: OfferLetter | null;
  onExportPdf?: (offer: OfferLetter) => void;
}

export const CandidateEvidenceCard = memo(function CandidateEvidenceCard({
  candidate,
  interviews,
  uploading = false,
  onUploadStageEvidence,
  onOpenEvaluationForm,
  onScheduleStageInterview,
  onOpenCandidateApproval,
  onOpenSalaryProposal,
  activeOffer,
  onExportPdf,
}: CandidateEvidenceCardProps) {
  const $ui = useAppUiText();
  const [filterMode, setFilterMode] = useState<"all" | "active" | "missing">("all");
  const [activeUploadStage, setActiveUploadStage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDocClick = useCallback(
    async (doc: any, e: React.MouseEvent) => {
      if (isOfferDocument(doc)) {
        e.preventDefault();
        const offer = await resolveOfferForDocument(candidate, doc, activeOffer);
        if (offer) openOfferDocumentPreview(offer, onExportPdf);
      }
    },
    [candidate, activeOffer, onExportPdf]
  );

  const normStage =
    candidate.stage === "applied" ? "cv_received" : candidate.stage === "interview" ? "hr_interview" : candidate.stage;
  const currentStageIdx = STAGE_TIMELINE_ORDER.indexOf(normStage);

  const stageResults = STAGE_EVIDENCE_RULES.map((rule) => {
    const check = rule.checkEvidence(candidate, interviews);
    const ruleIdx = STAGE_TIMELINE_ORDER.indexOf(rule.stageKey);
    const isPastOrCurrent = ruleIdx <= currentStageIdx && normStage !== "rejected";
    const isCurrent = normStage === rule.stageKey;
    let status: "verified" | "pending" | "upcoming" = "upcoming";
    if (check.isVerified) status = "verified";
    else if (isPastOrCurrent) status = "pending";
    return { rule, check, status, isCurrent, isPastOrCurrent };
  });

  const verifiedCount = stageResults.filter((r) => r.status === "verified").length;
  const pendingCount = stageResults.filter((r) => r.status === "pending").length;
  const totalStages = STAGE_EVIDENCE_RULES.length;
  const progressPercent = Math.round((verifiedCount / totalStages) * 100);

  const filteredResults = stageResults.filter((r) => {
    if (filterMode === "active") return r.isPastOrCurrent;
    if (filterMode === "missing") return r.status === "pending";
    return true;
  });

  const handleTriggerUpload = (stageKey: string) => {
    setActiveUploadStage(stageKey);
    if (fileInputRef.current) { fileInputRef.current.value = ""; fileInputRef.current.click(); }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeUploadStage) {
      await onUploadStageEvidence(activeUploadStage, file);
      setActiveUploadStage(null);
    }
  };

  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs">
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200">
              <i className="ri-shield-check-line text-purple-600" />
              {totalStages}{$ui("-Stage Audit Matrix")}</span>
            <span className="text-xs text-muted-foreground font-medium">{$ui("Stage Evidence & Compliance")}</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-foreground tracking-tight">{$ui("Funnel Evidence Checklist")}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Verified artifacts and documentary proof across each stage of the candidate lifecycle.")}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-black text-foreground">{verifiedCount}{" "}{$ui("of")}{" "}{totalStages}{" "}{$ui("Verified")}</p>
            <p className="text-[10px] text-muted-foreground font-medium">{progressPercent}{$ui("% Completed")}</p>
          </div>
          <div className="w-12 h-12 rounded-sm bg-primary text-primary-foreground flex items-center justify-center text-xs font-black shadow-xs">
            {progressPercent}%
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="pt-4 pb-2">
        <div className="w-full h-2 bg-muted rounded-sm overflow-hidden">
          <div className="h-full bg-gradient-to-r from-primary via-purple-600 to-emerald-500 rounded-sm transition-all duration-500" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      {/* Filter Toggles */}
      <div className="flex items-center gap-2 py-3 flex-wrap">
        {(["all", "active", "missing"] as const).map((mode) => (
          <button key={mode} type="button" onClick={() => setFilterMode(mode)}
            className={`px-3 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${
              filterMode === mode
                ? mode === "all" ? "bg-gray-900 text-primary-foreground shadow-2xs" : mode === "active" ? "bg-primary text-primary-foreground shadow-2xs" : "bg-amber-600 text-primary-foreground shadow-2xs"
                : "bg-muted text-foreground hover:bg-accent"
            }`}
          >
            {mode === "all" && $ui("All Stages ({{value0}})", { value0: (totalStages) })}
            {mode === "active" && $ui("Current & Passed ({{value0}})", { value0: (stageResults.filter((r) => r.isPastOrCurrent).length) })}
            {mode === "missing" && $ui("Pending Evidence ({{value0}})", { value0: (pendingCount) })}
          </button>
        ))}
      </div>

      {/* Stage Items */}
      <div className="space-y-3 pt-2">
        {filteredResults.map(({ rule, check, status, isCurrent }) => (
          <EvidenceStageItem
            key={rule.stageKey}
            rule={rule}
            check={check}
            status={status}
            isCurrent={isCurrent}
            uploading={uploading}
            onTriggerUpload={handleTriggerUpload}
            onScheduleStageInterview={onScheduleStageInterview}
            onOpenEvaluationForm={onOpenEvaluationForm}
            onOpenCandidateApproval={onOpenCandidateApproval}
            onOpenSalaryProposal={onOpenSalaryProposal}
            onDocClick={handleDocClick}
          />
        ))}
      </div>
    </div>
  );
});
