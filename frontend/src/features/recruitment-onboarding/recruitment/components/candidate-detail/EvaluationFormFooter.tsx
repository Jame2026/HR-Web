import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  return (
    <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Export:")}</span>
        <button
          type="button"
          onClick={onExportPdf}
          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-sm text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          title={$ui("Export official INTERVIEW RESULTS Form as PDF")}
        >
          <i className="ri-file-pdf-line text-rose-600 text-sm" />
          <span>{$ui("Export PDF")}</span>
        </button>
        <button
          type="button"
          disabled={exportingWord}
          onClick={onExportWord}
          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-sm text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
          title={$ui("Export official INTERVIEW RESULTS Form as Word (.docx)")}
        >
          {exportingWord ? (
            <i className="ri-loader-4-line animate-spin text-sm text-blue-600" />
          ) : (
            <i className="ri-file-word-line text-blue-600 text-sm" />
          )}
          <span>{exportingWord ? $ui("Exporting...") : $ui("Export Word")}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold text-foreground hover:bg-accent rounded-sm transition-colors cursor-pointer"
        >{$ui("Cancel")}</button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="px-5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-sm transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
        >
          <i className="ri-check-double-line" />
          {submitting ? $ui("Saving Evidence...") : $ui("Submit & Verify Evidence")}
        </button>
      </div>
    </div>
  );
});
