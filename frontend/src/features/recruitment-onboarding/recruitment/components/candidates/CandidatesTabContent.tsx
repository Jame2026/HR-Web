import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useEntranceAnimation } from "@/hooks/useEntranceAnimation";
import type { Candidate } from "../../types";
import { normalizeStage, formatRelative } from "../../hireUtils";
import { CandidateAvatar, RatingStars, StageSelect, EmptyState } from "../ui";
import { CandidateCard } from "./CandidateCard";
import { EditHiringInfoModal } from "../candidate-detail/EditHiringInfoModal";
import { CandidateCvPreviewModal } from "../modals/CandidateCvPreviewModal";

interface CandidatesTabContentProps {
  candidates: Candidate[];
  jobs?: any[];
  viewMode: "cards" | "list";
  canManage?: boolean;
  onOpenCreate: () => void;
  onOpenEdit?: (c: Candidate) => void;
  onUpdateStage: (id: string, stage: string) => void;
  onRate: (id: string, rating: number) => void;
  onDelete?: (id: string, name: string) => void;
  onMoveToOnboarding: (c: Candidate) => void;
  onUploadResume?: (id: string, file: File) => void;
  onOpenInterview?: (c: Candidate) => void;
  onOpenImport?: () => void;
}

export const CandidatesTabContent = memo(function CandidatesTabContent({
  candidates,
  viewMode,
  canManage = false,
  onOpenCreate,
  onOpenEdit,
  onUpdateStage,
  onRate,
  onDelete,
  onMoveToOnboarding,
  onUploadResume,
  onOpenInterview,
  onOpenImport,
}: CandidatesTabContentProps) {
  const $ui = useAppUiText();
  const [hiringInfoCandidate, setHiringInfoCandidate] = useState<Candidate | null>(null);
  const [previewCandidate, setPreviewCandidate] = useState<Candidate | null>(null);
  const { t } = useTranslation();
  const entranceRef = useEntranceAnimation(
    `${viewMode}:${candidates.map((candidate) => candidate.id).join(',')}`,
    viewMode === 'cards' ? ':scope > article' : 'tbody > tr',
  );

  const handleHiringInfoSaved = (updated: Partial<Candidate>) => {
    if (hiringInfoCandidate) {
      Object.assign(hiringInfoCandidate, updated);
    }
  };

  if (candidates.length === 0) {
    return (
      <EmptyState
        icon="ri-user-search-line"
        title={t("recruitment.candidates.empty.title")}
        description={t("recruitment.candidates.empty.description")}
      >
        {canManage && (
          <>
            <button
              type="button"
              onClick={onOpenCreate}
              className="px-3.5 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-sm shadow-sm hover:bg-primary transition-colors cursor-pointer"
            >
              {t("recruitment.addCandidate")}
            </button>
            {onOpenImport && (
              <button
                type="button"
                onClick={onOpenImport}
                className="px-3.5 py-2 bg-white border border-input text-foreground text-xs font-semibold rounded-sm shadow-sm hover:bg-accent transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <i className="ri-upload-cloud-2-line text-sm" />
                {t("recruitment.candidates.empty.import")}
              </button>
            )}
          </>
        )}
      </EmptyState>
    );
  }

  if (viewMode === "list") {
    return (
      <div ref={entranceRef} className="bg-white rounded-sm border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] text-foreground">
            <thead className="bg-muted text-[11px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">
              <tr>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.candidate")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.jobOpening")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.recruiter")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.stage")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.rating")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.applied")}</th>
                <th scope="col" className="px-5 py-3">{t("recruitment.table.resume")}</th>
                <th scope="col" className="px-5 py-3 text-right">{t("recruitment.table.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-accent transition-colors">
                  <td className="px-5 py-3 whitespace-nowrap">
                    <Link to={`/hire/candidates/${c.id}`} className="flex items-center gap-3 group">
                      <CandidateAvatar name={c.full_name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {c.candidate_code && (
                            <span className="text-[10px] font-mono font-medium text-foreground bg-muted px-1.5 py-px rounded border border-border">
                              {c.candidate_code}
                            </span>
                          )}
                          <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{c.full_name}</p>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {c.email} {c.location ? $ui("• {{value0}}", { value0: (c.location) }) : ""}
                        </p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap font-medium text-foreground">{c.job_postings?.title || $ui("Direct")}</td>
                  <td className="px-5 py-3 whitespace-nowrap text-xs text-foreground">
                    {c.assigned_recruiter ? $ui("{{value0}} {{value1}}", { value0: (c.assigned_recruiter.last_name), value1: (c.assigned_recruiter.first_name) }) : "—"}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <StageSelect
                      value={normalizeStage(c.stage)}
                      onChange={(next) => onUpdateStage(c.id, next)}
                      ariaLabel={`Change stage for ${c.full_name}`}
                    />
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <RatingStars value={c.rating || 0} onRate={(r) => onRate(c.id, r)} ariaLabel={`Rate ${c.full_name}`} />
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap text-xs text-muted-foreground tabular-nums">{formatRelative(c.applied_at)}</td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    {c.resume_url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewCandidate(c)}
                        className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <i className="ri-file-text-line" /> {t("recruitment.table.viewCv")}
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHiringInfoCandidate(c)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-primary bg-white hover:bg-accent rounded-sm transition-colors cursor-pointer inline-flex items-center gap-1 border border-border"
                        title={$ui("Add or Edit 33 Standard Hiring Information Fields")}
                      >
                        <i className="ri-file-user-line text-xs" />
                        {t("recruitment.table.hiringInfo")}
                      </button>
                      {c.stage === "hired" && (
                        <button
                          type="button"
                          onClick={() => onMoveToOnboarding(c)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-sm transition-colors cursor-pointer"
                        >
                          {t("recruitment.table.onboarding")}
                        </button>
                      )}
                      <Link
                        to={`/hire/candidates/${c.id}`}
                        className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title={$ui("View Profile")}
                        aria-label={$ui("View profile of {{value0}}", { value0: (c.full_name) })}
                      >
                        <i className="ri-arrow-right-line" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hiringInfoCandidate && (
          <EditHiringInfoModal
            isOpen={Boolean(hiringInfoCandidate)}
            onClose={() => setHiringInfoCandidate(null)}
            candidate={hiringInfoCandidate}
            onSaved={handleHiringInfoSaved}
          />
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
  }

  return (
    <>
      <div ref={entranceRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {candidates.map((c) => (
          <CandidateCard
            key={c.id}
            candidate={c}
            onUpdateStage={onUpdateStage}
            onRate={onRate}
            onMoveToOnboarding={onMoveToOnboarding}
            onUploadResume={onUploadResume}
            onEdit={onOpenEdit}
            onDelete={onDelete}
            onScheduleInterview={onOpenInterview ? () => onOpenInterview(c) : undefined}
            onOpenHiringInfo={setHiringInfoCandidate}
            onPreviewCv={setPreviewCandidate}
          />
        ))}
      </div>

      {hiringInfoCandidate && (
        <EditHiringInfoModal
          isOpen={Boolean(hiringInfoCandidate)}
          onClose={() => setHiringInfoCandidate(null)}
          candidate={hiringInfoCandidate}
          onSaved={handleHiringInfoSaved}
        />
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
    </>
  );
});
