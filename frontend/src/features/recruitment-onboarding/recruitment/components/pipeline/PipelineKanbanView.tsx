import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Candidate } from "../../types";
import { STAGE_CONFIG, PIPELINE_STAGES } from "../../constants";
import { normalizeStage } from "../../hireUtils";
import { CandidateAvatar, RatingStars, StageSelect } from "../ui";

interface PipelineKanbanViewProps {
  candidates: Candidate[];
  onUpdateStage: (id: string, stage: string) => void;
  onMoveToOnboarding: (c: Candidate) => void;
}

export const PipelineKanbanView = memo(function PipelineKanbanView({
  candidates,
  onUpdateStage,
  onMoveToOnboarding,
}: PipelineKanbanViewProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 pt-1 items-start min-h-[520px] w-full scrollbar-thin">
      {PIPELINE_STAGES.map((stage) => {
        const cfg = STAGE_CONFIG[stage] || STAGE_CONFIG.cv_received;
        const colCandidates = candidates.filter((c) => normalizeStage(c.stage) === stage);

        return (
          <section
            key={stage}
            aria-label={$ui("{{value0}} — {{value1}} candidates", { value0: (cfg.label), value1: (colCandidates.length) })}
            className="w-72 min-w-[280px] shrink-0 rounded-sm border border-border bg-muted p-3 flex flex-col min-h-[480px]"
          >
            {/* Stage Column Header */}
            <header className="flex items-center justify-between mb-3 pb-2.5 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: cfg.hex }} />
                <h4 className="text-[11px] font-semibold text-foreground uppercase tracking-wider truncate" title={$ui(cfg.label)}>
                  {$ui(cfg.label)}
                </h4>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-sm bg-white text-foreground border border-border tabular-nums">
                {colCandidates.length}
              </span>
            </header>

            {/* Candidate Mini Cards */}
            <div className="space-y-2.5 flex-1 overflow-y-auto no-scrollbar pr-0.5">
              {colCandidates.map((c) => {
                const currentNormStage = normalizeStage(c.stage);

                return (
                  <article
                    key={c.id}
                    className="bg-white p-3 rounded-sm border border-border shadow-sm hover:shadow-md hover:border-input transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <CandidateAvatar name={c.full_name} size="xs" />
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/hire/candidates/${c.id}`}
                            className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors truncate block"
                          >
                            {c.full_name}
                          </Link>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {c.job_postings?.title || $ui("General Application")}
                          </p>
                        </div>
                      </div>

                      {c.candidate_code && (
                        <span className="inline-block text-[10px] font-mono font-medium text-foreground bg-muted px-1.5 py-0.5 rounded border border-border mb-1.5">
                          {c.candidate_code}
                        </span>
                      )}

                      {c.rating ? (
                        <div className="mt-1">
                          <RatingStars value={c.rating} size="sm" />
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between gap-1.5">
                      <StageSelect
                        value={currentNormStage}
                        onChange={(next) => onUpdateStage(c.id, next)}
                        ariaLabel={`Change stage for ${c.full_name}`}
                      />

                      {currentNormStage === "hired" && (
                        <button
                          onClick={() => onMoveToOnboarding(c)}
                          className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[10px] uppercase tracking-wide rounded-sm hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                          title={$ui("Move to Onboarding")}
                        >
                          {t("recruitment.pipeline.onboard")}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {colCandidates.length === 0 && (
                <div className="h-28 flex items-center justify-center border-2 border-dashed border-border rounded-sm text-[11px] text-muted-foreground font-medium">
                  {t("recruitment.pipeline.empty")}
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
});
