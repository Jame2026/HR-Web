import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { CheckInStep } from "../../shared/checkInFlow";

interface StepProgressProps {
  current: CheckInStep;
  labels: [string, string, string];
}

/** Three-step progress indicator: completed steps get a tick, the current step is filled. */
export function StepProgress({ current, labels }: StepProgressProps) {
  const $ui = useAppUiText();
  return (
    <ol className="flex items-start gap-2 sm:gap-3">
      {labels.map((label, index) => {
        const step = (index + 1) as CheckInStep;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} className="flex min-w-0 flex-1 items-start gap-2">
            <span
              aria-hidden="true"
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground ring-1 ring-border"
              }`}
            >
              {done ? <i className="ri-check-line text-sm" /> : step}
            </span>
            <span className="min-w-0 pt-0.5">
              <span
                className={`block truncate text-xs font-semibold ${
                  active ? "text-foreground" : done ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {$ui(label)}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {done ? $ui("Completed") : active ? $ui("Current step") : $ui("Upcoming")}
              </span>
            </span>
            {index < labels.length - 1 && (
              <span aria-hidden="true" className="mt-3.5 hidden h-px min-w-4 flex-1 bg-border sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
