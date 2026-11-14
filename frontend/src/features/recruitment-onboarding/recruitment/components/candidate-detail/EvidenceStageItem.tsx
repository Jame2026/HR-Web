import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { StageEvidenceRule } from "../../constants/evidenceConfig";
import { isOfferDocument } from "../../utils/candidateDocumentUtils";

type StageEvidenceCheck = ReturnType<StageEvidenceRule["checkEvidence"]>;

interface EvidenceStageItemProps {
  rule: StageEvidenceRule;
  check: StageEvidenceCheck;
  status: "verified" | "pending" | "upcoming";
  isCurrent: boolean;
  uploading?: boolean;
  onTriggerUpload: (stageKey: string) => void;
  onScheduleStageInterview?: (stageKey: string) => void;
  onOpenEvaluationForm?: (stageKey: string) => void;
  onOpenCandidateApproval?: () => void;
  onOpenSalaryProposal?: () => void;
  onDocClick: (doc: any, e: React.MouseEvent) => void;
}

export const EvidenceStageItem = memo(function EvidenceStageItem({
  rule,
  check,
  status,
  isCurrent,
  uploading = false,
  onTriggerUpload,
  onScheduleStageInterview,
  onOpenEvaluationForm,
  onOpenCandidateApproval,
  onOpenSalaryProposal,
  onDocClick,
}: EvidenceStageItemProps) {
  const $ui = useAppUiText();
  const isInterviewStage = ["hr_interview", "hiring_manager_interview", "final_interview"].includes(rule.stageKey);

  return (
    <div
      className={`p-4 rounded-sm border transition-all ${
        isCurrent
          ? "bg-blue-50/30 border-primary ring-1 ring-primary/20 shadow-2xs"
          : status === "verified"
          ? "bg-white border-border hover:border-input"
          : status === "pending"
          ? "bg-amber-50/20 border-amber-200/80"
          : "bg-muted border-border opacity-70"
      }`}
    >
      {/* Stage Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`w-6 h-6 rounded-sm flex items-center justify-center text-xs font-bold shrink-0 ${
              status === "verified" ? "bg-emerald-100 text-emerald-700" : status === "pending" ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground"
            }`}
          >
            {status === "verified" ? <i className="ri-check-line" /> : <span>{rule.order}</span>}
          </div>
          <span className="text-xs font-bold text-foreground">{$ui("Stage")}{" "}{rule.order}: {rule.stageName}</span>
          {isInterviewStage && <span className="text-red-500 font-extrabold text-sm leading-none" title={$ui("Mandatory")}>*</span>}
          {isCurrent && <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-primary text-primary-foreground">{$ui("Current Stage")}</span>}
          <span className="text-xs text-muted-foreground font-normal">• {rule.responsibleRole}</span>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          {status === "verified" ? (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1"><i className="ri-checkbox-circle-fill text-emerald-600" />{" "}{$ui("Completed")}</span>
          ) : isCurrent ? (
            <span className="text-xs font-bold text-amber-700 flex items-center gap-1"><i className="ri-time-line text-amber-600" />{" "}{$ui("In Progress")}</span>
          ) : null}
          {rule.allowsUpload && (
            <button type="button" disabled={uploading} onClick={() => onTriggerUpload(rule.stageKey)}
              className="px-2.5 py-1 bg-white hover:bg-accent text-foreground border border-border text-xs font-medium rounded-sm transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <i className="ri-upload-2-line text-muted-foreground" />
              {check.attachedDocs.length > 0 ? $ui("Attach More") : $ui("Upload")}
            </button>
          )}
        </div>
      </div>

      {/* Interview 2-Step Forms */}
      {isInterviewStage && (
        <div className="mt-2.5 space-y-2 pt-2 border-t border-border">
          {/* Step 1: Schedule */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-muted rounded-sm border border-border gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {check.scheduled ? <i className="ri-checkbox-circle-fill text-emerald-600 text-lg shrink-0" /> : <i className="ri-calendar-line text-amber-600 text-lg shrink-0" />}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-foreground">{$ui("1. Interview Schedule Form")}</span>
                  <span className="text-red-500 font-bold">*</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {check.scheduled && check.linkedInterview?.scheduled_at
                    ? $ui("Scheduled: {{value0}} ({{value1}})", { value0: (new Date(check.linkedInterview.scheduled_at).toLocaleDateString()), value1: (check.linkedInterview.type || "Interview") })
                    : $ui("Schedule interview date, time & format first")}
                </p>
              </div>
            </div>
            {onScheduleStageInterview && (
              <button type="button" onClick={() => onScheduleStageInterview(rule.stageKey)}
                className={`px-3 py-1.5 text-xs font-bold rounded-sm border transition-all cursor-pointer shrink-0 ${check.scheduled ? "bg-white text-foreground border-border hover:bg-accent shadow-2xs" : "bg-primary text-primary-foreground border-primary hover:bg-primary shadow-xs"}`}
              >
                {check.scheduled ? $ui("Reschedule") : $ui("Schedule Interview")}
              </button>
            )}
          </div>

          {/* Step 2: Evaluation */}
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-muted rounded-sm border gap-3 ${check.scheduled ? "border-border" : "opacity-60 bg-muted"}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              {check.evaluated ? <i className="ri-checkbox-circle-fill text-emerald-600 text-lg shrink-0" /> : check.scheduled ? <i className="ri-edit-circle-line text-purple-600 text-lg shrink-0" /> : <i className="ri-lock-line text-muted-foreground text-lg shrink-0" />}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-foreground">{$ui("2. Interview Evaluation Form")}</span>
                  <span className="text-red-500 font-bold">*</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {check.evaluated ? $ui("Completed: {{value0}}", { value0: (check.attachedDocs[0]?.notes || "Scorecard recorded") }) : check.scheduled ? $ui("Interview scheduled! Complete evaluation scorecard") : $ui("Locked — Schedule interview first")}
                </p>
              </div>
            </div>
            {onOpenEvaluationForm && (
              <button type="button" disabled={!check.scheduled} onClick={() => onOpenEvaluationForm(rule.stageKey)}
                className={`px-3 py-1.5 text-xs font-bold rounded-sm border transition-all shrink-0 ${!check.scheduled ? "bg-muted text-muted-foreground border-border cursor-not-allowed" : check.evaluated ? "bg-white text-foreground border-border hover:bg-accent shadow-2xs cursor-pointer" : "bg-purple-600 text-white border-purple-600 hover:bg-purple-700 shadow-xs cursor-pointer"}`}
              >
                {check.evaluated ? $ui("View Scorecard") : $ui("Fill Evaluation")}
              </button>
            )}
          </div>

          {isCurrent && (!check.scheduled || !check.evaluated) && (
            <div className="flex items-center gap-1.5 pt-1 text-[11px] text-amber-800 font-medium">
              <span className="text-red-500 font-bold">*</span>
              <span>{$ui("Both forms must be completed before candidate can advance to next stage.")}</span>
            </div>
          )}
        </div>
      )}

      {/* Non-interview summary & action buttons */}
      {!isInterviewStage && (
        <div className="mt-1 text-xs text-foreground space-y-2">
          <p className={status === "verified" ? "text-emerald-700 font-medium" : "text-muted-foreground"}>{check.summary}</p>
          {rule.stageKey === "candidate_approval" && onOpenCandidateApproval && (
            <button type="button" onClick={onOpenCandidateApproval} className="px-3 py-1.5 bg-primary/10 hover:bg-primary/15 text-primary border border-primary/20 rounded-sm font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <i className="ri-file-check-line text-sm" />{$ui("Candidate Approval Form (CAF)")}</button>
          )}
          {rule.stageKey === "salary_negotiation" && onOpenSalaryProposal && (
            <button type="button" onClick={onOpenSalaryProposal} className="px-3 py-1.5 bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 rounded-sm font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <i className="ri-money-dollar-circle-line text-sm text-violet-600" />{$ui("Salary Proposal Form")}</button>
          )}
        </div>
      )}

      {/* Attached Evidence Documents */}
      {check.attachedDocs.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2 flex-wrap pt-2 border-t border-gray-50">
          <span className="text-[11px] font-medium text-muted-foreground">{$ui("Attached:")}</span>
          {check.attachedDocs.map((doc, idx) =>
            isOfferDocument(doc) ? (
              <button key={doc.url || idx} type="button" onClick={(e) => onDocClick(doc, e)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium rounded-sm shadow-2xs cursor-pointer"
              >
                <i className="ri-file-shield-line text-blue-600" />
                <span className="truncate max-w-[240px]">{doc.name}</span>
                <i className="ri-eye-line text-[10px] text-blue-600" />
              </button>
            ) : (
              <a key={doc.url || idx} href={doc.url} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-accent border border-border text-foreground text-xs font-medium rounded-sm shadow-2xs"
              >
                <i className="ri-file-text-line text-muted-foreground" />
                <span className="truncate max-w-[240px]">{doc.name}</span>
                <i className="ri-external-link-line text-[10px] text-muted-foreground" />
              </a>
            )
          )}
        </div>
      )}
    </div>
  );
});
