import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { sanitizeRichText } from "@/lib/sanitizeRichText";
import type { ComplaintSuggestion } from "../types";

interface ComplaintDetailContentProps {
  item: ComplaintSuggestion;
}

const DETAIL_PROSE_CLASSES =
  "text-sm text-foreground leading-relaxed font-sans space-y-2 " +
  "[&_h1]:text-lg [&_h1]:font-bold [&_h1]:text-foreground [&_h1]:mb-2 " +
  "[&_h2]:text-base [&_h2]:font-bold [&_h2]:text-foreground [&_h2]:mb-1.5 " +
  "[&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-foreground [&_h3]:mb-1 " +
  "[&_h4]:text-sm [&_h4]:font-semibold [&_h4]:text-foreground [&_h4]:mb-1 " +
  "[&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-foreground [&_p]:mb-2 " +
  "[&_strong]:font-semibold [&_strong]:text-foreground " +
  "[&_ul]:list-disc [&_ul]:list-inside [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:list-inside [&_ol]:space-y-1 " +
  "[&_li]:text-sm [&_li]:text-foreground";

export const ComplaintDetailContent = memo(function ComplaintDetailContent({
  item,
}: ComplaintDetailContentProps) {
  const $ui = useAppUiText();
  const rawSuggestion = item.suggestion || "";
  const suggestionSections = rawSuggestion
    ? rawSuggestion
        .split(/\n\n|(?=\b(?:Step\s*\d|\d+\.|\d+\))\b)/gi)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="bg-white border border-border rounded-xl p-5 shadow-2xs space-y-5">
      {/* 1. Complaint / Suggestion Detail */}
      <div>
        <div className="flex items-center gap-2 pb-2">
          <div className="w-6 h-6 rounded bg-primary text-primary-foreground flex items-center justify-center text-xs shadow-2xs">
            <i className="ri-file-text-line" />
          </div>
          <h3 className="text-base font-semibold text-foreground">{$ui("Complaint / Suggestion Detail")}</h3>
        </div>
        <div className="border-b border-border mb-3.5" />

        <div
          className={DETAIL_PROSE_CLASSES}
          // safe-anything:ignore — DOMPurify-sanitized via sanitizeRichText (tag/attr allowlist).
          dangerouslySetInnerHTML={{
            __html: sanitizeRichText(
              item.details || "<p class='text-muted-foreground italic'>No detailed description provided.</p>"
            ),
          }}
        />
      </div>

      {/* 2. Suggestion */}
      {(item.suggestion || suggestionSections.length > 0) && (
        <div className="pt-3 border-t border-border">
          <div className="flex items-center gap-2 pb-2">
            <i className="ri-lightbulb-line text-amber-500 text-base" />
            <h3 className="text-base font-semibold text-foreground">{$ui("Suggestion")}</h3>
          </div>
          <div className="border-b border-border mb-3.5" />

          <div className="space-y-3">
            {suggestionSections.length > 1 ? (
              suggestionSections.map((sec, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <div
                    className={`flex-1 ${DETAIL_PROSE_CLASSES}`}
                    dangerouslySetInnerHTML={{ __html: sanitizeRichText(sec) }}
                  />
                </div>
              ))
            ) : (
              <div
                className={DETAIL_PROSE_CLASSES}
                // safe-anything:ignore — DOMPurify-sanitized via sanitizeRichText (tag/attr allowlist).
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichText(
                    item.suggestion || "<p class='text-muted-foreground italic'>No suggestions recorded.</p>"
                  ),
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
});
