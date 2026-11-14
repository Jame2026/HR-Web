import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { STAGE_CONFIG } from "../../constants";
import { normalizeStage } from "../../hireUtils";

interface StageBadgeProps {
  stage: string;
  size?: "sm" | "md";
  className?: string;
}

export const StageBadge = memo(function StageBadge({ stage, size = "sm", className = "" }: StageBadgeProps) {
  const $ui = useAppUiText();
  const cfg = STAGE_CONFIG[normalizeStage(stage)] || STAGE_CONFIG.cv_received;
  const pad = size === "md" ? "px-2.5 py-1" : "px-2 py-1";
  const text = size === "md" ? "text-[11px]" : "text-[10px]";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border font-semibold uppercase tracking-wide ${pad} ${text} ${cfg.bg} ${cfg.text} ${cfg.border} ${className}`}
      title={$ui(cfg.label)}
    >
      <span className="w-1.5 h-1.5 rounded-sm shrink-0" style={{ backgroundColor: cfg.hex }} />
      {$ui(cfg.label)}
    </span>
  );
});
