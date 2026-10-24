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
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-gray-50/80 rounded-2xl border border-gray-100 gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#253C7D] text-white flex items-center justify-center font-bold text-sm">
          {candidate.full_name?.charAt(0) || "C"}
        </div>
        <div>
          <h4 className="text-sm font-bold text-gray-900">{candidate.full_name}</h4>
          <p className="text-xs text-gray-500">
            Target: {candidate.job_postings?.title || "Applicant"} • {candidate.candidate_code || "CAN"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onExportPdf}
          className="px-2.5 py-1 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
          title="Export official Interview Results Form as PDF"
        >
          <i className="ri-file-pdf-line text-rose-600" />
          <span>PDF Form</span>
        </button>
        <button
          type="button"
          disabled={exportingWord}
          onClick={onExportWord}
          className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs disabled:opacity-50"
          title="Export official Interview Results Form as Word (.docx)"
        >
          {exportingWord ? (
            <i className="ri-loader-4-line animate-spin text-blue-600" />
          ) : (
            <i className="ri-file-word-line text-blue-600" />
          )}
          <span>Word Form</span>
        </button>
        <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-gray-100 border border-gray-200 text-gray-600 hidden sm:inline-block">
          {responsibleRole}
        </span>
      </div>
    </div>
  );
});
