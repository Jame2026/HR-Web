import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { Link } from "react-router-dom";
import type { Candidate } from "../../types";
import { STAGE_CONFIG, PIPELINE_STAGES } from "../../constants";
import { initials, formatRelative } from "../../hireUtils";
import { CandidateCvPreviewModal } from "../modals/CandidateCvPreviewModal";

interface PendingCvReviewListProps {
  candidates: Candidate[];
  onUpdateCandidateStage: (id: string, stage: string) => void;
}

export const PendingCvReviewList = memo(function PendingCvReviewList({
  candidates,
  onUpdateCandidateStage,
}: PendingCvReviewListProps) {
  const $ui = useAppUiText();
  const [previewCandidate, setPreviewCandidate] = useState<Candidate | null>(null);
  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-sm bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
            <i className="ri-file-search-line" />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground">{$ui("Pending CV Review")}</h3>
            <p className="text-[11px] text-muted-foreground">{$ui("Applicants in your responsibility scope awaiting stage advancement")}</p>
          </div>
        </div>
        <span className="text-xs font-black px-2.5 py-0.5 rounded-sm bg-amber-50 text-amber-700 border border-amber-200">
          {candidates.length}{$ui("Candidates")}</span>
      </div>

      {candidates.length === 0 ? (
        <div className="py-8 text-center border-2 border-dashed border-border rounded-sm">
          <i className="ri-checkbox-circle-line text-3xl text-emerald-500 mb-1" />
          <p className="text-xs font-bold text-foreground">{$ui("All CV reviews caught up!")}</p>
          <p className="text-[11px] text-muted-foreground">{$ui("No applicants currently pending review for this role.")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((c) => {
            const normStage =
              c.stage === "applied" ? "cv_received" : c.stage === "interview" ? "hr_interview" : c.stage;
            const stageCfg = STAGE_CONFIG[normStage] || STAGE_CONFIG.cv_received;

            return (
              <div
                key={c.id}
                className="p-4 rounded-sm border border-border hover:border-input hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-sm bg-gradient-to-tr from-primary to-[#3B5998] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {initials(c.full_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {c.candidate_code && (
                        <span className="text-[9px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          {c.candidate_code}
                        </span>
                      )}
                      <Link
                        to={`/hire/candidates/${c.id}`}
                        className="font-extrabold text-sm text-foreground hover:text-primary transition-colors truncate"
                      >
                        {c.full_name}
                      </Link>
                      <span
                        className={`text-[9px] font-black px-2 py-0.5 rounded-sm uppercase border ${stageCfg.bg} ${stageCfg.text} ${stageCfg.border}`}
                      >
                        {$ui(stageCfg.label)}
                      </span>
                    </div>

                    <p className="text-xs text-foreground font-medium mt-0.5 truncate">
                      {c.job_postings?.title || $ui("General Application")}{" "}
                      <span className="text-muted-foreground">({c.job_postings?.department || $ui("General")})</span>
                    </p>

                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1 flex-wrap">
                      <span>
                        <i className="ri-time-line mr-1 text-amber-500" />{$ui("Applied")}{formatRelative(c.applied_at)}
                      </span>
                      {c.location && (
                        <span>
                          <i className="ri-map-pin-line mr-1 text-muted-foreground" />
                          {c.location}
                        </span>
                      )}
                      {c.resume_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewCandidate(c)}
                          className="text-primary hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <i className="ri-file-text-line" />{$ui("View Resume")}</button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                  <select
                    value={normStage}
                    onChange={(e) => onUpdateCandidateStage(c.id, e.target.value)}
                    className="text-xs font-bold px-3 py-2 bg-muted border border-border rounded-sm text-foreground focus:outline-none cursor-pointer"
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st} value={st}>{$ui("Move to:")}{STAGE_CONFIG[st]?.label || st}
                      </option>
                    ))}
                  </select>

                  <Link
                    to={`/hire/candidates/${c.id}`}
                    className="px-3.5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-sm shadow-2xs transition-colors whitespace-nowrap"
                  >{$ui("Full Profile →")}</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CandidateCvPreviewModal
        isOpen={Boolean(previewCandidate)}
        onClose={() => setPreviewCandidate(null)}
        candidateName={previewCandidate?.full_name}
        position={previewCandidate?.job_title || previewCandidate?.position || previewCandidate?.job_postings?.title || undefined}
        appliedDate={previewCandidate?.applied_at ? formatRelative(previewCandidate.applied_at) : undefined}
        fileUrl={previewCandidate?.resume_url}
        fileName={previewCandidate?.resume_name || undefined}
      />
    </div>
  );
});
