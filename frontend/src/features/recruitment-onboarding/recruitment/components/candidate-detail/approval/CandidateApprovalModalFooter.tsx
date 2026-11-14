import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface FooterProps {
  saving: boolean;
  disabled: boolean;
  isCompleted: boolean;
  onSave: () => void;
  onExportPdf: () => void;
  onExportWord: () => void;
  onAdvanceNext: () => void;
  onClose: () => void;
}

export const CandidateApprovalModalFooter = memo(function CandidateApprovalModalFooter({
  saving,
  disabled,
  isCompleted,
  onSave,
  onExportPdf,
  onExportWord,
  onAdvanceNext,
  onClose,
}: FooterProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-4 px-6 border-t border-border bg-white flex items-center justify-between">
      <button
        type="button"
        disabled={saving || disabled}
        onClick={onSave}
        className="px-4 py-2 bg-muted hover:bg-accent text-foreground rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
      >
        <i className="ri-save-line" /> {saving ? $ui("Saving...") : $ui("Save Draft")}
      </button>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onExportPdf}
          className="px-3.5 py-2 bg-white hover:bg-primary/5 text-primary border border-primary/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          title={$ui("Export Candidate Approval Form as PDF")}
        >
          <i className="ri-file-pdf-line text-sm text-primary" />{$ui("Export PDF")}</button>

        <button
          type="button"
          disabled={disabled}
          onClick={onExportWord}
          className="px-3.5 py-2 bg-white hover:bg-primary/5 text-primary border border-primary/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          title={$ui("Export Candidate Approval Form as Word Document (.docx)")}
        >
          <i className="ri-file-word-line text-sm text-primary" />{$ui("Export Word (.docx)")}</button>

        {isCompleted ? (
          <button
            type="button"
            onClick={onAdvanceNext}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <i className="ri-check-double-line text-base" />{$ui("Approve & Advance to Salary Negotiation")}</button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-primary hover:bg-[#091E42] text-primary-foreground rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >{$ui("Close & Complete Later")}</button>
        )}
      </div>
    </div>
  );
});
