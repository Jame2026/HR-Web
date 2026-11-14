import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface CandidateSourceWidgetProps {
  source?: string | null;
}

export const CandidateSourceWidget = memo(function CandidateSourceWidget({
  source,
}: CandidateSourceWidgetProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-sm border border-border p-6 shadow-2xs space-y-2">
      <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("SOURCING CHANNEL")}</span>
      <div className="flex items-center gap-2 text-xs font-bold text-foreground">
        <i className="ri-share-forward-line text-muted-foreground text-sm" />
        <span>{source || "LinkedIn"}</span>
      </div>
    </div>
  );
});
