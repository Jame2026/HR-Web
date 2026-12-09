import { useId, useState, type SubmitEvent } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import type { AttendanceReasonAction } from "../../attendanceReason";

interface Props {
  action: AttendanceReasonAction;
  processing: boolean;
  /** The server's own sentence, e.g. "You are 16 minutes late for your 8:00 AM shift." */
  prompt?: string | null;
  onSubmit: (reason: string) => Promise<void>;
  onCancel: () => void;
}

export function AttendanceReasonForm({ action, processing, prompt, onSubmit, onCancel }: Readonly<Props>) {
  const tx = useUiText();
  const inputId = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  const isCheckIn = action === "late-in";
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason.trim()) { setError(true); return; }
    void onSubmit(reason.trim());
  };

  return (
    <form id="attendance-reason-form" onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card p-2" aria-busy={processing}>
      <label htmlFor={inputId} className="block text-sm font-semibold text-foreground">
        {tx(isCheckIn ? "Late check-in reason" : "Early check-out reason")}
      </label>
      {prompt && (
        <p role="status" className="text-xs leading-snug text-foreground">{tx(prompt)}</p>
      )}
      <textarea
        id={inputId}
        required
        rows={3}
        maxLength={500}
        value={reason}
        disabled={processing}
        onChange={event => { setReason(event.target.value); setError(false); }}
        onKeyDown={event => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        aria-invalid={error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        placeholder={tx(isCheckIn ? "Please explain why you are checking in late." : "Please explain why you are leaving early.")}
        className="w-full min-w-0 resize-y rounded-lg border border-input bg-background p-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      />
      {error && <p id={`${inputId}-error`} role="alert" className="text-xs text-destructive">{tx("Please enter a reason.")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={processing} onClick={onCancel} className="h-8 px-3">
          {tx("Cancel")}
        </Button>
      </div>
    </form>
  );
}
