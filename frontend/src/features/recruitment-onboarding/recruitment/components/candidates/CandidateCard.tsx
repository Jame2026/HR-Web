import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Candidate } from "../../types";
import { evaluateStageSla } from "../../constants/slaConfig";
import { normalizeStage, formatRelative } from "../../hireUtils";
import { CandidateAvatar, RatingStars, StageSelect } from "../ui";

interface CandidateCardProps {
  candidate: Candidate;
  onUpdateStage: (id: string, stage: string) => void;
  onRate: (id: string, rating: number) => void;
  onMoveToOnboarding: (c: Candidate) => void;
  onUploadResume?: (id: string, file: File) => void;
  onEdit?: (c: Candidate) => void;
  onDelete?: (id: string, name: string) => void;
  onScheduleInterview?: () => void;
  onOpenHiringInfo?: (c: Candidate) => void;
  onPreviewCv?: (c: Candidate) => void;
}

export const CandidateCard = memo(function CandidateCard({
  candidate,
  onUpdateStage,
  onRate,
  onMoveToOnboarding,
  onUploadResume,
  onEdit,
  onDelete,
  onOpenHiringInfo,
  onPreviewCv,
}: CandidateCardProps) {
  const $ui = useAppUiText();
  const normStage = normalizeStage(candidate.stage);
  const candSla = evaluateStageSla(candidate.stage, candidate.applied_at, true);

  return (
    <article className="bg-white rounded-sm border border-border p-4 shadow-sm hover:shadow-md hover:border-input transition-[box-shadow,border-color] flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <Link to={`/hire/candidates/${candidate.id}`} className="flex items-center gap-3 min-w-0">
            <CandidateAvatar name={candidate.full_name} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {candidate.candidate_code && (
                  <span className="text-[10px] font-mono font-medium text-foreground bg-muted px-1.5 py-px rounded border border-border">
                    {candidate.candidate_code}
                  </span>
                )}
                <h4 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                  {candidate.full_name}
                </h4>
              </div>
              <p className="text-[11px] text-muted-foreground truncate">{$ui("Applied")}{$ui(formatRelative(candidate.applied_at))}
              </p>
            </div>
          </Link>

          <StageSelect
            value={normStage}
            onChange={(next) => onUpdateStage(candidate.id, next)}
            ariaLabel={`Change stage for ${candidate.full_name}`}
          />
        </div>

        {/* Vacancy Info */}
        <div className="px-3 py-2.5 bg-muted rounded-sm border border-border text-xs mb-3">
          <p className="font-semibold text-foreground truncate">
            {candidate.job_postings?.title || $ui("Direct Application")}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
            <span>{candidate.job_postings?.department || $ui("General")}</span>
            <span className="capitalize">{candidate.source}</span>
          </div>
        </div>

        {/* Meta Badges */}
        {(candidate.location || candidate.assigned_recruiter || (candidate.tags && candidate.tags.length > 0) || (candSla && candidate.stage !== "hired" && candidate.stage !== "rejected")) && (
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] mb-3">
            {candidate.location && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-foreground font-medium">
                <i className="ri-map-pin-line text-muted-foreground" /> {candidate.location}
              </span>
            )}
            {candidate.assigned_recruiter && (
              <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 font-medium border border-violet-100">
                {candidate.assigned_recruiter.first_name}
              </span>
            )}
            {candSla && candidate.stage !== "hired" && candidate.stage !== "rejected" && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium border ${candSla.isOverdue ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-blue-50 text-blue-700 border-blue-200"}`}>
                <i className={candSla.isOverdue ? "ri-alarm-warning-line" : "ri-time-line"} />
                {candSla.badgeText}
              </span>
            )}
            {candidate.tags && candidate.tags.slice(0, 2).map((t) => (
              <span key={t} className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-medium border border-blue-100">
                #{t}
              </span>
            ))}
          </div>
        )}

        {/* Rating & Resume */}
        <div className="flex items-center justify-between mb-1">
          <RatingStars value={candidate.rating || 0} onRate={(r) => onRate(candidate.id, r)} ariaLabel={`Rate ${candidate.full_name}`} />

          {candidate.resume_url ? (
            onPreviewCv ? (
              <button
                type="button"
                onClick={() => onPreviewCv(candidate)}
                className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-file-text-line" />{$ui("Resume")}</button>
            ) : (
              <a
                href={candidate.resume_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                <i className="ri-file-text-line" />{$ui("Resume")}</a>
            )
          ) : (
            <label className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center gap-1">
              <i className="ri-upload-2-line" />{$ui("Add resume")}<input
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadResume(candidate.id, f);
                }}
              />
            </label>
          )}
        </div>
      </div>

      {/* Card Bottom Actions */}
      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-2">
          {onOpenHiringInfo && (
            <button
              type="button"
              onClick={() => onOpenHiringInfo(candidate)}
              className="px-2 py-1 text-[11px] font-semibold text-primary bg-white hover:bg-accent rounded-sm cursor-pointer inline-flex items-center gap-1 border border-border"
              title={$ui("Add or Edit 33 Standard Hiring Information Fields")}
            >
              <i className="ri-file-user-line text-xs" />{$ui("Hiring Info")}</button>
          )}
          <Link
            to={`/hire/candidates/${candidate.id}`}
            className="text-[11px] font-semibold text-muted-foreground hover:text-primary transition-colors"
          >{$ui("View Profile →")}</Link>
        </div>

        <div className="flex items-center gap-1">
          {candidate.stage === "hired" && (
            <button
              onClick={() => onMoveToOnboarding(candidate)}
              className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-sm cursor-pointer inline-flex items-center gap-1"
              title={$ui("Transfer to Onboarding module")}
            >
              <i className="ri-user-shared-line text-xs" />{$ui("Onboarding")}</button>
          )}
          {onEdit && (
            <button onClick={() => onEdit(candidate)} className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-sm cursor-pointer" title={$ui("Edit")} aria-label={$ui("Edit {{value0}}", { value0: (candidate.full_name) })}>
              <i className="ri-edit-line text-sm" />
            </button>
          )}
          {onDelete && (
            <button onClick={() => onDelete(candidate.id, candidate.full_name)} className="p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-sm cursor-pointer" title={$ui("Delete")} aria-label={$ui("Delete {{value0}}", { value0: (candidate.full_name) })}>
              <i className="ri-delete-bin-line text-sm" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
