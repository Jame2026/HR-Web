import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useMemo } from "react";
import type { Candidate, Interview } from "../../types";
import { STAGE_CONFIG, STAGE_TIMELINE_ORDER } from "../../constants";
import { RECRUITMENT_PHASES, STAGE_GUIDANCE_MAP, getPhaseForStage, getPhaseIndex } from "../../constants/processPhasesConfig";
import { checkInterviewStageProgressionGate } from "../../constants/evidenceConfig";

interface CandidateProcessTrackerProps {
  candidate: Candidate;
  interviews?: Interview[];
  onUpdateStage: (stage: string) => void;
  onOpenSchedule?: () => void;
  onOpenCandidateApproval?: () => void;
  onOpenSalaryProposal?: () => void;
}

export const CandidateProcessTracker = memo(function CandidateProcessTracker({
  candidate,
  interviews = [],
  onUpdateStage,
  onOpenSchedule,
  onOpenCandidateApproval,
  onOpenSalaryProposal,
}: CandidateProcessTrackerProps) {
  const $ui = useAppUiText();
  const [showAllSteps, setShowAllSteps] = useState(false);
  const normStage = candidate.stage === "applied" ? "cv_received" : candidate.stage === "interview" ? "hr_interview" : candidate.stage;
  const currentStageIdx = STAGE_TIMELINE_ORDER.indexOf(normStage);
  const currentPhase = getPhaseForStage(normStage);
  const currentPhaseIdx = currentPhase ? getPhaseIndex(currentPhase.id) : 0;
  const currentCfg = STAGE_CONFIG[normStage] || STAGE_CONFIG.cv_received;
  const guidance = STAGE_GUIDANCE_MAP[normStage] || STAGE_GUIDANCE_MAP.cv_received;

  const nextStageKey = currentStageIdx >= 0 && currentStageIdx < STAGE_TIMELINE_ORDER.length - 1 ? STAGE_TIMELINE_ORDER[currentStageIdx + 1] : null;
  const nextCfg = nextStageKey ? STAGE_CONFIG[nextStageKey] : null;

  const advanceCheck = useMemo(() => {
    if (!nextStageKey) return { allowed: false, reason: "Candidate is at the final stage" };
    return checkInterviewStageProgressionGate(normStage, nextStageKey, candidate, interviews);
  }, [normStage, nextStageKey, candidate, interviews]);

  const handleActionClick = () => {
    if (guidance.actionType === "schedule_interview" && onOpenSchedule) onOpenSchedule();
    else if (guidance.actionType === "open_caf" && onOpenCandidateApproval) onOpenCandidateApproval();
    else if (guidance.actionType === "create_proposal" && onOpenSalaryProposal) onOpenSalaryProposal();
    else if (nextStageKey && advanceCheck.allowed) onUpdateStage(nextStageKey);
  };

  return (
    <div className="bg-white rounded-sm border border-border shadow-sm p-6 mb-6 space-y-5">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black tracking-widest text-primary uppercase px-2.5 py-0.5 rounded-sm bg-blue-50 border border-blue-200">{$ui("Recruitment Process")}</span>
            <span className="text-xs font-bold text-muted-foreground">{$ui("Phase")}{currentPhaseIdx + 1}{" "}{$ui("of 4 • Stage")}{" "}{currentStageIdx + 1}{" "}{$ui("of")}{" "}{STAGE_TIMELINE_ORDER.length}
            </span>
          </div>
          <h2 className="text-lg font-black text-foreground tracking-tight mt-1">{$ui("Candidate Hiring Progression")}</h2>
        </div>

        <button
          type="button"
          onClick={() => setShowAllSteps(!showAllSteps)}
          className="text-xs font-bold text-primary hover:text-blue-800 flex items-center gap-1.5 self-start sm:self-center transition-colors cursor-pointer"
        >
          <i className={showAllSteps ? "ri-contract-up-line" : "ri-expand-diagonal-line"} />
          {showAllSteps ? $ui("Hide 14 Micro-Steps") : $ui("View All 14 Steps")}
        </button>
      </div>

      {/* 4 Macro Phases Milestone Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {RECRUITMENT_PHASES.map((phase, pIdx) => {
          const isPassedPhase = currentPhaseIdx > pIdx && normStage !== "rejected";
          const isCurrentPhase = currentPhaseIdx === pIdx && normStage !== "rejected";
          const completedCount = phase.stages.filter((s) => STAGE_TIMELINE_ORDER.indexOf(s) < currentStageIdx).length;

          return (
            <div
              key={phase.id}
              className={`rounded-sm p-4 border transition-all flex flex-col justify-between relative overflow-hidden ${
                isCurrentPhase
                  ? "bg-gradient-to-br from-blue-50/90 to-indigo-50/50 border-primary ring-2 ring-primary/20 shadow-xs"
                  : isPassedPhase
                  ? "bg-emerald-50/40 border-emerald-200/80"
                  : "bg-muted border-border opacity-75"
              }`}
            >
              {isCurrentPhase && <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full pointer-events-none" />}
              <div className="flex items-center justify-between mb-2">
                <span className={`w-6 h-6 rounded-sm flex items-center justify-center text-xs font-black ${
                  isPassedPhase ? "bg-emerald-600 text-primary-foreground" : isCurrentPhase ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}>
                  {isPassedPhase ? <i className="ri-check-line" /> : pIdx + 1}
                </span>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-sm ${
                  isPassedPhase ? "bg-emerald-100 text-emerald-800" : isCurrentPhase ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                }`}>
                  {isPassedPhase ? $ui("Completed") : isCurrentPhase ? $ui("{{value0}}/{{value1}} Done", { value0: (completedCount), value1: (phase.stages.length) }) : $ui("Upcoming")}
                </span>
              </div>
              <div>
                <p className="text-xs font-black text-foreground leading-tight flex items-center gap-1.5">
                  <i className={`${phase.icon} text-sm ${isCurrentPhase ? "text-primary" : "text-muted-foreground"}`} />
                  {phase.name}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium mt-0.5">{phase.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Stage & Next Guidance Banner */}
      <div className="p-4 rounded-sm bg-muted border border-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className="w-10 h-10 rounded-sm flex items-center justify-center text-lg text-white shadow-xs shrink-0"
            style={{ backgroundColor: currentCfg.hex }}
          >
            <i className={currentCfg.icon} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-foreground">{$ui("Current:")}{" "}{$ui(currentCfg.label)}</span>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">•</span>
              <span className="text-xs text-foreground font-medium">{guidance.description}</span>
            </div>
            <p className="text-xs font-bold text-primary mt-1 flex items-center gap-1.5">
              <i className="ri-arrow-right-circle-line text-sm" />
              <span>{guidance.nextPrompt}</span>
            </p>
          </div>
        </div>

        {nextStageKey && normStage !== "hired" && normStage !== "rejected" && (
          <div className="flex items-center gap-2 self-stretch md:self-auto shrink-0">
            <button
              type="button"
              onClick={handleActionClick}
              disabled={!advanceCheck.allowed}
              title={advanceCheck.reason || undefined}
              className={`w-full md:w-auto px-4 py-2.5 rounded-sm font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer ${
                advanceCheck.allowed ? "bg-primary hover:bg-primary text-primary-foreground" : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              <span>{$ui("Advance to")}{" "}{$ui(nextCfg?.label)}</span>
              <i className="ri-arrow-right-line" />
            </button>
          </div>
        )}
      </div>

      {/* Expandable 14 Micro-Steps View */}
      {showAllSteps && (
        <div className="pt-2 border-t border-border animate-fadeIn">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {STAGE_TIMELINE_ORDER.map((st, idx) => {
              const cfg = STAGE_CONFIG[st] || { label: st, icon: "ri-circle-line" };
              const isPast = currentStageIdx > idx && normStage !== "rejected";
              const isNow = normStage === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateStage(st)}
                  className={`p-2 rounded-sm text-left border text-xs transition-all cursor-pointer ${
                    isNow
                      ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                      : isPast
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                      : "bg-white text-foreground border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] mb-1 opacity-80">
                    <span>#{idx + 1}</span>
                    {isPast ? <i className="ri-check-line font-bold" /> : isNow ? <span>{$ui("Active")}</span> : null}
                  </div>
                  <p className="truncate font-semibold text-[11px]">{$ui(cfg.label)}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
