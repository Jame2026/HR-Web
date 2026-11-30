import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { MAX_REASON_LENGTH, REASON_SUGGESTIONS } from "../../shared/checkInFlow";

interface ReasonStepProps {
  checkout?: boolean;
  reason: string;
  onChange: (reason: string) => void;
  error: string | null;
}

export function ReasonStep({ checkout = false, reason, onChange, error }: ReasonStepProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-foreground">{$ui(checkout ? "Reason for Checking Out Outside" : "Reason for Working Outside")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{$ui("Provide a clear reason for the outside-work activity.")}</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="working-outside-reason" className="block text-sm font-semibold text-foreground">
          {$ui("Reason")} <span className="text-red-500">*</span>
        </label>
        <textarea
          id="working-outside-reason"
          rows={5}
          value={reason}
          maxLength={MAX_REASON_LENGTH}
          onChange={(event) => onChange(event.target.value)}
          placeholder={$ui("Example: Visiting a client office to provide technical support...")}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "working-outside-reason-error" : undefined}
          className={`w-full resize-y rounded-[6px] border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 dark:bg-background ${
            error
              ? "border-rose-300 focus:border-rose-500 focus:ring-rose-500"
              : "border-slate-200 focus:border-[#0284c7] focus:ring-[#0284c7] dark:border-border"
          }`}
        />
        {error && (
          <p id="working-outside-reason-error" role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {$ui(error)}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted-foreground">{$ui("Select a suggestion or write your own reason.")}</span>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {reason.length} {$ui("characters")}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {REASON_SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onChange(suggestion)}
            className="cursor-pointer rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
          >
            {$ui(suggestion)}
          </button>
        ))}
      </div>
    </div>
  );
}
