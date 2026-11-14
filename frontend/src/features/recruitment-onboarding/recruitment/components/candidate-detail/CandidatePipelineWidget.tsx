import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Candidate, Interview } from "../../types";
import { STAGE_CONFIG, STAGE_TIMELINE_ORDER } from "../../constants";
import { RECRUITMENT_PHASES, getPhaseForStage } from "../../constants/processPhasesConfig";
import {
  isStageInterviewScheduled,
  isStageInterviewEvaluated,
  isCandidateApprovalVerified,
} from "../../constants/evidenceConfig";

interface CandidatePipelineWidgetProps {
  currentStage: string;
  candidate?: Candidate | null;
  interviews?: Interview[];
  onUpdateStage: (stage: string) => void;
  onOpenCandidateApproval?: () => void;
  onOpenSalaryProposal?: () => void;
}

export const CandidatePipelineWidget = memo(function CandidatePipelineWidget({
  currentStage,
  candidate,
  interviews = [],
  onUpdateStage,
  onOpenCandidateApproval,
  onOpenSalaryProposal,
}: CandidatePipelineWidgetProps) {
  const $ui = useAppUiText();
  const normStage =
    currentStage === "applied" ? "cv_received" : currentStage === "interview" ? "hr_interview" : currentStage;
  const currentIndex = STAGE_TIMELINE_ORDER.indexOf(normStage);
  const activePhase = getPhaseForStage(normStage);

  // Default expanded phases: active phase is open, others can be toggled
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>(() => ({
    [activePhase?.id || "sourcing"]: true,
  }));

  const togglePhase = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  return (
    <div className="bg-white rounded-sm border border-border p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">{$ui("RECRUITMENT PIPELINE")}</span>
          <span className="text-xs font-bold text-foreground">{$ui("Sequential Stages (14)")}</span>
        </div>
        <span className="text-[11px] font-bold text-primary px-2 py-0.5 rounded-md bg-blue-50">{$ui("Stage")}{currentIndex >= 0 ? currentIndex + 1 : 1}/14
        </span>
      </div>

      {/* Grouped by the 4 Clear Phases */}
      <div className="space-y-2.5">
        {RECRUITMENT_PHASES.map((phase, pIdx) => {
          const isPhaseOpen = !!expandedPhases[phase.id];
          const phaseIndices = phase.stages.map((s) => STAGE_TIMELINE_ORDER.indexOf(s));
          const minIdx = Math.min(...phaseIndices);
          const maxIdx = Math.max(...phaseIndices);
          const isPhaseCompleted = currentIndex > maxIdx && normStage !== "rejected";
          const isPhaseCurrent = currentIndex >= minIdx && currentIndex <= maxIdx;

          return (
            <div
              key={phase.id}
              className={`rounded-sm border transition-all overflow-hidden ${
                isPhaseCurrent
                  ? "border-primary/30 bg-blue-50/20"
                  : isPhaseCompleted
                  ? "border-emerald-200/70 bg-emerald-50/10"
                  : "border-border bg-muted"
              }`}
            >
              {/* Phase Header Accordion Trigger */}
              <button
                type="button"
                onClick={() => togglePhase(phase.id)}
                className="w-full flex items-center justify-between p-3 text-left cursor-pointer hover:bg-accent transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-5 h-5 rounded-sm flex items-center justify-center text-[10px] font-black ${
                      isPhaseCompleted
                        ? "bg-emerald-600 text-primary-foreground"
                        : isPhaseCurrent
                        ? "bg-primary text-primary-foreground ring-2 ring-primary/20"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isPhaseCompleted ? <i className="ri-check-line" /> : pIdx + 1}
                  </span>
                  <div>
                    <p className="text-xs font-black text-foreground leading-none">{phase.name}</p>
                    <p className="text-[10px] text-muted-foreground font-medium mt-0.5">{phase.subtitle}</p>
                  </div>
                </div>

                <i
                  className={`ri-arrow-down-s-line text-sm text-muted-foreground transition-transform ${
                    isPhaseOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Sub-stages inside this phase */}
              {isPhaseOpen && (
                <div className="px-3 pb-3 pt-1 space-y-1 border-t border-border">
                  {phase.stages.map((stage) => {
                    const idx = STAGE_TIMELINE_ORDER.indexOf(stage);
                    const isCurrent = normStage === stage;
                    const isPassed = currentIndex > idx && normStage !== "rejected";
                    const isNext = idx === currentIndex + 1;
                    const isLocked = idx > currentIndex + 1;

                    const isInterviewStage = ["hr_interview", "hiring_manager_interview", "final_interview"].includes(stage);
                    const isApprovalStage = stage === "candidate_approval";
                    const isFormVerified =
                      isInterviewStage && candidate
                        ? isStageInterviewScheduled(stage, interviews) && isStageInterviewEvaluated(stage, candidate, interviews)
                        : isApprovalStage && candidate
                        ? isCandidateApprovalVerified(candidate)
                        : false;
                    const requiresForm = isInterviewStage || isApprovalStage;

                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => {
                          onUpdateStage(stage);
                          if (stage === "candidate_approval" && onOpenCandidateApproval) {
                            onOpenCandidateApproval();
                          } else if (stage === "salary_negotiation" && onOpenSalaryProposal) {
                            onOpenSalaryProposal();
                          }
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-sm text-left transition-all ${
                          isCurrent
                            ? "bg-white border border-primary/40 shadow-xs ring-1 ring-primary/20"
                            : isPassed
                            ? "hover:bg-white/80 text-foreground"
                            : isNext
                            ? "hover:bg-white/80 text-foreground font-medium"
                            : "opacity-50 hover:opacity-80 text-muted-foreground cursor-not-allowed"
                        }`}
                        title={isLocked ? $ui("Complete previous stages first") : undefined}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <span
                            className={`w-4 h-4 rounded-sm flex items-center justify-center text-[9px] shrink-0 ${
                              isCurrent
                                ? "bg-primary text-primary-foreground"
                                : isPassed
                                ? "bg-emerald-600 text-primary-foreground"
                                : "border border-input bg-white"
                            }`}
                          >
                            {isPassed ? <i className="ri-check-line" /> : idx + 1}
                          </span>
                          <span
                            className={`text-xs truncate ${
                              isCurrent ? "font-black text-primary" : isPassed ? "font-bold text-foreground" : "font-medium"
                            }`}
                          >
                            {STAGE_CONFIG[stage]?.label || stage}
                          </span>
                        </div>

                        {requiresForm && (
                          <span
                            className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                              isFormVerified
                                ? "bg-emerald-100 text-emerald-800"
                                : isCurrent
                                ? "bg-purple-100 text-purple-800 animate-pulse"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {isFormVerified ? $ui("Verified") : $ui("Required")}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
