import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import type { LeaveRequest } from "../../types";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";

interface LeaveApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRequest: LeaveRequest | null;
  approvalAction: "approved" | "rejected";
  approvalNote: string;
  setApprovalNote: (note: string) => void;
  processingApproval: boolean;
  onConfirm: () => Promise<void>;
}

const ACTIONS = {
  approved: {
    label: "Approve",
    prompt: "Do you want to approve the leave request for {{value0}}?",
    fieldLabel: "Reason for Approval",
  },
  rejected: {
    label: "Reject",
    prompt: "Reject the leave request for {{value0}} and record why it was denied.",
    fieldLabel: "Reason for Rejection",
  },
} as const;

export const LeaveApprovalModal = memo(function LeaveApprovalModal({
  isOpen,
  onClose,
  selectedRequest,
  approvalAction,
  approvalNote,
  setApprovalNote,
  processingApproval,
  onConfirm,
}: LeaveApprovalModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !selectedRequest) return null;

  const { label, prompt, fieldLabel } = ACTIONS[approvalAction];
  const employeeName = getLeaveEmployeeName(selectedRequest.employees);
  const canConfirm = approvalNote.trim().length > 0 && !processingApproval;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canConfirm) return;
    await onConfirm();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !processingApproval) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl gap-3 rounded-xl">
        <DialogTitle className="border-b border-border pb-3 pr-8 text-primary">{$ui(label)}</DialogTitle>
        <DialogDescription>{$ui(prompt, { value0: employeeName })}</DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-sm">
            <span>{$ui(fieldLabel)}<span className="text-destructive"> *</span></span>
            <textarea
              rows={3}
              maxLength={4000}
              required
              disabled={processingApproval}
              value={approvalNote}
              onChange={(event) => setApprovalNote(event.target.value)}
              className="block w-full rounded-md border border-input bg-card px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" disabled={processingApproval} onClick={onClose}>
              {$ui("Cancel")}
            </Button>
            <Button
              type="submit"
              variant={approvalAction === "approved" ? "default" : "destructive"}
              disabled={!canConfirm}
            >
              {processingApproval ? $ui("Saving...") : $ui(label)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
});
