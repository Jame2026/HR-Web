import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { useRef, useState, type SubmitEvent } from "react";
import type { TimeRequest } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

const actions = {
  approve: {
    label: "Approve",
    prompt: "Do you want to approve the request for {{name}}?",
    fieldLabel: "Reason for Approval",
  },
  reject: {
    label: "Reject",
    prompt: "Reject the request for {{name}} and record why it was denied.",
    fieldLabel: "Reason for Rejection",
  },
  void: {
    label: "Void",
    prompt: "Cancel the pending request for {{name}}. It will remain in the list as Cancelled.",
    fieldLabel: "Reason for Voiding",
  },
} as const;

export type TimeRequestDecision = keyof typeof actions;

interface Props {
  action: TimeRequestDecision;
  request: TimeRequest;
  onClose: () => void;
  onConfirm: (remark: string) => Promise<void>;
}

/** Confirm dialog for approve / reject / void with a remark; blocks double submits. */
export function TimeRequestDecisionDialog({ action, request, onClose, onConfirm }: Readonly<Props>) {
  const $ui = useUiText();
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const { label, prompt, fieldLabel } = actions[action];

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current || !remark.trim()) return;
    busy.current = true;
    setSubmitting(true);
    setError("");
    try {
      await onConfirm(remark.trim());
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to update the time request."));
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy.current) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl gap-3 rounded-xl">
        <DialogTitle className="border-b border-border pb-3 pr-8 text-primary">{$ui(label)}</DialogTitle>
        <DialogDescription>
          {$ui(prompt, { name: getAttendanceEmployeeName(request.employees) })}
        </DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-sm">
            <span>{$ui(fieldLabel)}<span className="text-destructive"> *</span></span>
            <textarea
              rows={3}
              maxLength={request.approval_instance_id ? 2000 : 4000}
              required
              disabled={submitting}
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              className="block w-full rounded-md border border-input bg-card px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>{$ui("Cancel")}</Button>
            <Button type="submit" variant={action === "approve" ? "default" : "destructive"} disabled={submitting || !remark.trim()}>
              {submitting ? $ui("Saving...") : $ui(label)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
