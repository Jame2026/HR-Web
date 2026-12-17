import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useRef, useState, type FormEvent } from "react";
import type { MissionRecord } from "../../types";

/** Same wording and rules as the Time Request decision dialog. */
const actions = {
  approve: { label: "Approve", prompt: "Do you want to approve the mission for {{name}}?", fieldLabel: "Reason for Approval" },
  reject: { label: "Reject", prompt: "Reject the mission for {{name}} and record why it was denied.", fieldLabel: "Reason for Rejection" },
  void: { label: "Void", prompt: "Void the mission for {{name}}. It will remain in the list as Rejected.", fieldLabel: "Reason for Voiding" },
  delete: { label: "Delete", prompt: "Delete the mission for {{name}}? It moves to the Recycle Bin with its status kept, so restoring it brings it back as it was.", fieldLabel: "Reason for Deleting" },
} as const;

export type MissionDecision = keyof typeof actions;

interface Props {
  action: MissionDecision;
  /** The employees' records the action applies to; several for a mission with a team. */
  missions: MissionRecord[];
  onClose: () => void;
  onConfirm: (remark: string) => Promise<void>;
}

/** Confirm dialog for approve / reject / void / delete with a required reason; blocks double submits. */
export function MissionDecisionDialog({ action, missions, onClose, onConfirm }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const { label, prompt, fieldLabel } = actions[action];
  const [first] = missions;
  const name = missions.length > 1
    ? $ui("{{value0}} employees", { value0: missions.length })
    : first?.employees ? formatKhmerFullName(first.employees as never) : $ui("this employee");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current || !remark.trim()) return;
    busy.current = true;
    setSubmitting(true);
    setError("");
    try {
      await onConfirm(remark.trim());
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to update the mission."));
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy.current) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl gap-3 rounded-xl">
        <DialogTitle className="border-b border-border pb-3 pr-8 text-primary">{$ui(label)}</DialogTitle>
        <DialogDescription>{$ui(prompt, { name })}</DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-sm">
            <span>{$ui(fieldLabel)}<span className="text-destructive"> *</span></span>
            <textarea
              rows={3}
              maxLength={2000}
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
