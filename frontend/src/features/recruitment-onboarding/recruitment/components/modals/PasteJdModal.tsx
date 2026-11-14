import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import { heuristicExtractJd, type ExtractedJdData } from "../../utils/jdExtractor";
import { toast } from "@/components/Toast";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onApply: (data: ExtractedJdData) => void;
}

export const PasteJdModal = memo(function PasteJdModal({ isOpen, onClose, onApply }: Props) {
  const $ui = useAppUiText();
  const [text, setText] = useState("");

  if (!isOpen) return null;

  const handlePasteFromClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) setText(clipText);
    } catch {
      toast(appUiText("Clipboard Access"), appUiText("Please paste text using Ctrl+V / Cmd+V into the field."), "info");
    }
  };

  const handleProcess = () => {
    if (!text.trim()) {
      toast(appUiText("Input Required"), appUiText("Please paste the job description text first."), "warning");
      return;
    }
    const extracted = heuristicExtractJd(text);
    if (!extracted.job_summary && !extracted.responsibilities && !extracted.requirements) {
      toast(appUiText("Warning"), appUiText("Could not detect clear sections, but populated summary with the text."), "info");
    }
    onApply(extracted);
    setText("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-border max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#172554] via-[#1e3a8a] to-primary text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-lg shadow-inner">
              <i className="ri-file-text-line" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">{$ui("Paste Raw JD Text")}</h3>
              <p className="text-xs text-blue-100/80">{$ui("Intelligent auto-parser detects Summary, Duties, and Skills")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-foreground">{$ui("Paste JD Text Below")}</label>
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer bg-blue-50 hover:bg-blue-100/80 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
            >
              <i className="ri-clipboard-line" />{$ui("Paste Clipboard")}</button>
          </div>
          <textarea
            rows={11}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={$ui("Paste Job Description content here... e.g.: Position: Senior Accountant Reports to: Finance Director Job Summary: Responsible for managing financial reporting and ledgers... Responsibilities: • Prepare monthly balance sheets • Coordinate audit reviews Requirements: • 3+ years experience in corporate finance")}
            className="w-full p-3.5 bg-muted rounded-2xl border border-border text-xs text-foreground placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"
          />
        </div>

        {/* Footer */}
        <div className="p-4 bg-muted border-t border-border flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={handleProcess}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-[#1e3066] text-primary-foreground text-xs font-extrabold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
          >
            <i className="ri-magic-line text-amber-300" />
            <span>{$ui("Auto-Fill Form")}</span>
          </button>
        </div>
      </div>
    </div>
  );
});
