import { memo } from "react";

interface EvaluationFormFooterProps {
  exportingWord: boolean;
  submitting: boolean;
  canSubmit: boolean;
  onExportPdf: () => void;
  onExportWord: () => void;
  onClose: () => void;
}

export const EvaluationFormFooter = memo(function EvaluationFormFooter({
  exportingWord,
  submitting,
  canSubmit,
  onExportPdf,
  onExportWord,
  onClose,
}: EvaluationFormFooterProps) {
  return (
    <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
          Export:
        </span>
        <button
          type="button"
          onClick={onExportPdf}
          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          title="Export official INTERVIEW RESULTS Form as PDF"
        >
          <i className="ri-file-pdf-line text-rose-600 text-sm" />
          <span>Export PDF</span>
        </button>
        <button
          type="button"
          disabled={exportingWord}
          onClick={onExportWord}
          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
          title="Export official INTERVIEW RESULTS Form as Word (.docx)"
        >
          {exportingWord ? (
            <i className="ri-loader-4-line animate-spin text-sm text-blue-600" />
          ) : (
            <i className="ri-file-word-line text-blue-600 text-sm" />
          )}
          <span>{exportingWord ? "Exporting..." : "Export Word"}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="px-5 py-2 bg-[#253C7D] hover:bg-[#1E3064] text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
        >
          <i className="ri-check-double-line" />
          {submitting ? "Saving Evidence..." : "Submit & Verify Evidence"}
        </button>
      </div>
    </div>
  );
});
