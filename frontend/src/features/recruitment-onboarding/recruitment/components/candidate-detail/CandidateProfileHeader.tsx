import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Candidate } from "../../types";
import { STAGE_CONFIG } from "../../constants";
import { evaluateStageSla } from "../../constants/slaConfig";
import { normalizeStage, formatDateTime } from "../../hireUtils";
import { StageBadge, CandidateAvatar } from "../ui";
import {
  RECRUITMENT_PHASES,
  getPhaseForStage,
  getPhaseIndex,
} from "../../constants/processPhasesConfig";

interface CandidateProfileHeaderProps {
  candidate: Candidate;
  onUpdateStage: (stage: string) => void;
  onOpenSchedule: () => void;
}

export const CandidateProfileHeader = memo(function CandidateProfileHeader({
  candidate,
  onUpdateStage,
  onOpenSchedule,
}: CandidateProfileHeaderProps) {
  const $ui = useAppUiText();
  const normStage = normalizeStage(candidate.stage);
  const isHired = normStage === "hired";
  const isRejected = normStage === "rejected";
  const candSla = evaluateStageSla(candidate.stage, candidate.applied_at, true);
  const currentPhase = getPhaseForStage(normStage);
  const currentPhaseIdx = currentPhase ? getPhaseIndex(currentPhase.id) : 0;

  return (
    <div className="bg-white rounded-sm border border-border p-5 sm:p-6 shadow-sm mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <CandidateAvatar name={candidate.full_name} size="lg" className="!w-14 !h-14 !text-base" />
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              {candidate.candidate_code && (
                <span className="px-2 py-0.5 rounded-md bg-muted border border-border text-foreground font-mono font-medium text-[11px]">
                  {candidate.candidate_code}
                </span>
              )}
              <h1 className="text-xl sm:text-2xl font-semibold text-foreground capitalize tracking-tight flex items-center gap-2 flex-wrap">
                <span>{candidate.full_name}</span>
                {candidate.kh_name && (
                  <span className="text-base sm:text-lg font-medium text-muted-foreground font-khmer">
                    ({candidate.kh_name})
                  </span>
                )}
              </h1>
              <StageBadge stage={normStage} size="md" />
              {currentPhase && normStage !== "rejected" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium bg-muted text-foreground border border-border">
                  <i className={`${currentPhase.icon} text-primary`} aria-hidden="true" />{$ui("Phase")}{currentPhaseIdx + 1}: {currentPhase.name}
                </span>
              )}
            </div>

            {/* Tags Row */}
            <div className="flex items-center gap-2 flex-wrap text-xs text-foreground">
              {candidate.job_postings?.title && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted font-medium text-foreground">
                  <i className="ri-briefcase-line text-muted-foreground" aria-hidden="true" /> {candidate.job_postings.title}
                </span>
              )}
              {candidate.location && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-100 font-medium text-blue-700">
                  <i className="ri-map-pin-line text-blue-500" aria-hidden="true" /> {candidate.location}
                </span>
              )}
              {candidate.assigned_recruiter && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 border border-violet-100 font-medium text-violet-700">
                  <i className="ri-user-star-line text-violet-500" aria-hidden="true" /> {candidate.assigned_recruiter.last_name} {candidate.assigned_recruiter.first_name}
                </span>
              )}
              {candSla && candidate.stage !== "hired" && candidate.stage !== "rejected" && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium border ${candSla.isOverdue ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-blue-50 border-blue-200 text-blue-700"}`}>
                  <i className={candSla.isOverdue ? "ri-alarm-warning-line" : "ri-time-line"} aria-hidden="true" />
                  {candSla.badgeText}
                </span>
              )}

              {candidate.tags && candidate.tags.map((t) => (
                <span key={t} className="inline-flex items-center px-2 py-0.5 rounded-md bg-muted font-medium text-foreground text-[11px]">
                  #{t}
                </span>
              ))}
            </div>

            {/* Contact Meta Row */}
            <div className="flex items-center gap-4 flex-wrap text-xs text-muted-foreground pt-1">
              {candidate.email && (
                <span className="flex items-center gap-1.5">
                  <i className="ri-mail-line text-muted-foreground" aria-hidden="true" /> {candidate.email}
                </span>
              )}
              {candidate.phone && (
                <span className="flex items-center gap-1.5">
                  <i className="ri-phone-line text-muted-foreground" aria-hidden="true" /> {candidate.phone}
                </span>
              )}
              {candidate.expected_salary && (
                <span className="flex items-center gap-1.5 text-emerald-700 font-medium tabular-nums">
                  <i className="ri-money-dollar-circle-line" aria-hidden="true" /> ${$ui(candidate.expected_salary.toLocaleString())}/mo
                </span>
              )}
              {candidate.notice_period && (
                <span className="flex items-center gap-1.5 text-amber-700">
                  <i className="ri-time-line" aria-hidden="true" /> {candidate.notice_period}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <i className="ri-calendar-line text-muted-foreground" aria-hidden="true" />{" "}{$ui("Applied")}{" "}{$ui(formatDateTime(candidate.applied_at))}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Header Actions */}
        <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-center">
          <button
            onClick={onOpenSchedule}
            className="px-3.5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold rounded-sm shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-calendar-event-line" aria-hidden="true" />{$ui("Schedule Interview")}</button>

          {/* Stage Dropdown */}
          <div className="relative">
            <select
              value={normStage}
              onChange={(e) => onUpdateStage(e.target.value)}
              aria-label={$ui("Pipeline stage")}
              className="px-3 py-2 bg-white hover:bg-accent border border-input rounded-sm text-xs font-semibold text-foreground shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer appearance-none pr-8"
            >
              {RECRUITMENT_PHASES.map((ph, pIdx) => (
                <optgroup key={ph.id} label={$ui("Phase {{value0}}: {{value1}}", { value0: (pIdx + 1), value1: (ph.name) })}>
                  {ph.stages.map((st) => (
                    <option key={st} value={st}>
                      {STAGE_CONFIG[st]?.label || st}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label={$ui("Terminal")}>
                <option value="rejected">{$ui("Rejected")}</option>
              </optgroup>
            </select>
            <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none text-sm" aria-hidden="true" />
          </div>

          {isHired ? (
            <div className="flex items-center gap-2">
              <span className="px-3 py-2 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5">
                <i className="ri-checkbox-circle-fill text-emerald-600" aria-hidden="true" />{$ui("Hired")}</span>
              <Link
                to="/onboarding"
                className="px-3 py-2 rounded-sm bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <i className="ri-compass-3-line" aria-hidden="true" />{$ui("View in Onboarding")}</Link>
            </div>
          ) : isRejected ? (
            <span className="px-3 py-2 rounded-sm bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5">
              <i className="ri-close-circle-fill text-rose-600" aria-hidden="true" />{$ui("Rejected")}</span>
          ) : (
            <button
              onClick={() => onUpdateStage("hired")}
              className="px-3.5 py-2 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <i className="ri-user-received-2-line" aria-hidden="true" />{$ui("Move to Onboarding")}</button>
          )}
        </div>
      </div>
    </div>
  );
});
