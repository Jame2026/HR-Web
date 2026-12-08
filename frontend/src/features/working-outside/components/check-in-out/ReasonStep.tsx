import { useUiText as useAppUiText } from "@/hooks/useUiText";
import {
  MAX_REASON_LENGTH,
  REASON_SUGGESTIONS,
  composeReason,
} from "../../shared/checkInFlow";

interface ReasonStepProps {
  checkout?: boolean;
  /** Free-text detail typed by the employee. */
  detail: string;
  /** Selected activity chip, or "" when none is chosen. */
  tag: string;
  onDetailChange: (detail: string) => void;
  onTagChange: (tag: string) => void;
  error: string | null;
}

export function ReasonStep({ checkout = false, detail, tag, onDetailChange, onTagChange, error }: ReasonStepProps) {
  const $ui = useAppUiText();
  const combined = composeReason(tag, detail);
  const counterId = "working-outside-reason-counter";

  return (
    <div className="space-y-3.5">
      <h2 className="text-[17px] font-semibold text-foreground">{$ui("Why are you outside?")}</h2>

      <div role="group" aria-label={$ui("Reason")} className="flex flex-wrap gap-2">
        {REASON_SUGGESTIONS.map((suggestion) => {
          const active = tag === suggestion;
          return (
            <button
              key={suggestion}
              type="button"
              aria-pressed={active}
              onClick={() => onTagChange(active ? "" : suggestion)}
              className={`cursor-pointer rounded-full border px-3.5 py-2 text-[13px] transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/60"
              }`}
            >
              {$ui(suggestion)}
            </button>
          );
        })}
      </div>

      <textarea
        id="working-outside-reason"
        rows={4}
        value={detail}
        maxLength={MAX_REASON_LENGTH}
        onChange={(event) => onDetailChange(event.target.value)}
        placeholder={$ui("Add details (optional if a tag is chosen)")}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "working-outside-reason-error" : counterId}
        className={`w-full min-h-[110px] resize-y rounded-2xl border bg-background px-3.5 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 ${
          error
            ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200 dark:border-rose-800"
            : "border-input focus:border-primary focus:ring-primary/20"
        }`}
      />

      <div className="flex items-start justify-between gap-3">
        {error ? (
          <p id="working-outside-reason-error" role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {$ui(error)}
          </p>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            {checkout ? $ui("Reason for Checking Out Outside") : $ui("Provide a clear reason for the outside-work activity.")}
          </span>
        )}
        <span id={counterId} className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
          {combined.length}/{MAX_REASON_LENGTH}
        </span>
      </div>
    </div>
  );
}
