import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { STAGE_CONFIG, PIPELINE_STAGES } from "../../constants";
import { normalizeStage } from "../../hireUtils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

interface StageSelectProps {
  value: string;
  onChange: (stage: string) => void;
  size?: "sm" | "md";
  className?: string;
  ariaLabel?: string;
}

export const StageSelect = memo(function StageSelect({
  value,
  onChange,
  size = "sm",
  className = "",
  ariaLabel = "Pipeline stage",
}: StageSelectProps) {
  const $ui = useAppUiText();
  const norm = normalizeStage(value);
  const cfg = STAGE_CONFIG[norm] || STAGE_CONFIG.cv_received;
  const pad = size === "md" ? "px-3 h-9" : "px-2 h-8";
  const text = size === "md" ? "text-[11px]" : "text-[10px]";

  return (
    <Select value={norm} onValueChange={onChange}>
      <SelectTrigger
        aria-label={$ui(ariaLabel)}
        className={`w-auto border uppercase tracking-wide font-semibold shadow-none ${pad} ${text} ${cfg.bg} ${cfg.text} ${cfg.border} ${className}`}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cfg.hex }} />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PIPELINE_STAGES.map((st) => (
          <SelectItem key={st} value={st} className="text-xs">
            {STAGE_CONFIG[st]?.label || st}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
});
