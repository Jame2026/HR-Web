import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { STAGE_ORDER, STATUS_CONFIG } from "../../constants";

interface OffboardingProgressStepperProps {
  currentStatus: string;
  onUpdateStatus: (newStatus: string) => void;
}

export const OffboardingProgressStepper = memo(function OffboardingProgressStepper({
  currentStatus,
  onUpdateStatus,
}: OffboardingProgressStepperProps) {
  const $ui = useAppUiText();
  const currentIndex = STAGE_ORDER.indexOf(currentStatus);

  return (
    <div className="flex items-center gap-1 w-full bg-muted p-1.5 rounded-xl border border-border mb-4">
      {STAGE_ORDER.map((stage, idx) => {
        const isPassed = idx < currentIndex;
        const isCurrent = idx === currentIndex;
        const cfg = STATUS_CONFIG[stage];

        return (
          <button
            key={stage}
            onClick={() => onUpdateStatus(stage)}
            className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer truncate flex items-center justify-center gap-1 ${
              isCurrent
                ? `${cfg.bg} ${cfg.text} border ${cfg.border} shadow-2xs`
                : isPassed
                ? "text-emerald-700 bg-emerald-50/60"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
            title={$ui("Set stage to {{value0}}", { value0: (cfg.label) })}
          >
            {isPassed ? (
              <i className="ri-checkbox-circle-fill text-emerald-600 shrink-0" />
            ) : (
              <i className={`${cfg.icon} shrink-0`} />
            )}
            <span className="truncate">{$ui(cfg.label)}</span>
          </button>
        );
      })}
    </div>
  );
});
