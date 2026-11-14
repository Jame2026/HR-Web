import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface EvaluationCandidateBannerProps {
  candidate: Candidate;
  responsibleRole: string;
  exportingWord: boolean;
  onExportPdf: () => void;
  onExportWord: () => void;
}

export const EvaluationCandidateBanner = memo(function EvaluationCandidateBanner({
  candidate,
  responsibleRole,
  exportingWord,
  onExportPdf,
  onExportWord,
}: EvaluationCandidateBannerProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-muted rounded-sm border border-border gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-sm bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm">
          {candidate.full_name?.charAt(0) || "C"}
        </div>
        <div>
          <h4 className="text-sm font-bold text-foreground">{candidate.full_name}</h4>
          <p className="text-xs text-muted-foreground">{$ui("Target:")}{candidate.job_postings?.title || $ui("Applicant")} • {candidate.candidate_code || $ui("CAN")}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onExportPdf}
          className="px-2.5 py-1 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-sm text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
          title={$ui("Export official Interview Results Form as PDF")}
        >
          <i className="ri-file-pdf-line text-rose-600" />
          <span>{$ui("PDF Form")}</span>
        </button>
        <button
          type="button"
          disabled={exportingWord}
          onClick={onExportWord}
          className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-sm text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs disabled:opacity-50"
          title={$ui("Export official Interview Results Form as Word (.docx)")}
        >
          {exportingWord ? (
            <i className="ri-loader-4-line animate-spin text-blue-600" />
          ) : (
            <i className="ri-file-word-line text-blue-600" />
          )}
          <span>{$ui("Word Form")}</span>
        </button>
        <span className="text-[10px] font-bold px-2 py-1 rounded-sm bg-muted border border-border text-foreground hidden sm:inline-block">
          {responsibleRole}
        </span>
      </div>
    </div>
  );
});
