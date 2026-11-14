import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";

interface CandidateCvOcrTextTabProps {
  rawText?: string | null;
}

export const CandidateCvOcrTextTab = memo(function CandidateCvOcrTextTab({
  rawText,
}: CandidateCvOcrTextTabProps) {
  const $ui = useAppUiText();
  const [copySuccess, setCopySuccess] = useState(false);

  const handleCopyText = () => {
    if (!rawText) return;
    navigator.clipboard.writeText(rawText);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  return (
    <div className="flex-1 p-5 overflow-auto bg-muted flex flex-col">
      <div className="flex items-center justify-between mb-3 bg-white px-4 py-2.5 rounded-xl border border-border shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold text-foreground">
          <i className="ri-file-text-line text-blue-600" />
          <span>{$ui("OCR & Extracted Plain Text")}</span>
          <span className="text-[10px] text-muted-foreground font-medium font-mono">
            ({rawText?.length || 0}{$ui("characters)")}</span>
        </div>
        <button
          type="button"
          onClick={handleCopyText}
          className="px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <i className={copySuccess ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
          <span>{copySuccess ? $ui("Copied!") : $ui("Copy Full Text")}</span>
        </button>
      </div>

      <div className="flex-1 bg-white p-5 rounded-2xl border border-border shadow-2xs font-mono text-xs text-foreground leading-relaxed whitespace-pre-wrap select-text overflow-auto">
        {rawText || $ui("No text could be extracted from this document.")}
      </div>
    </div>
  );
});
