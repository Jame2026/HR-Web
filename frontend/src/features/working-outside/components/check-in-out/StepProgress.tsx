import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { CheckInStep } from "../../shared/checkInFlow";

interface StepProgressProps {
  current: CheckInStep;
  labels: [string, string, string];
}

/**
 * Segmented progress bar for the check-in sheet: equal-width bars with the
 * completed/current segments filled, plus the step names underneath.
 */
export function StepProgress({ current, labels }: StepProgressProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden="true">
        {labels.map((label, index) => (
          <span
            key={label}
            className={`h-1 flex-1 rounded-full transition-colors ${
              index + 1 <= current ? "bg-primary" : "bg-border"
            }`}
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {$ui("Step")} {current} {$ui("of")} {labels.length}: {$ui(labels[current - 1])}
      </p>
      <ol className="mt-1.5 flex justify-between gap-2">
        {labels.map((label, index) => {
          const step = (index + 1) as CheckInStep;
          const done = step < current;
          const active = step === current;
          return (
            <li
              key={label}
              aria-current={active ? "step" : undefined}
              className={`text-[12px] ${
                active ? "font-semibold text-primary" : done ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {$ui(label)}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
