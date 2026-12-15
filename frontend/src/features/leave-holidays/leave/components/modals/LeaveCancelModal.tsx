import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import type { LeaveRequest } from "../../types";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";

interface LeaveCancelModalProps {
  isOpen: boolean;
  onClose: () => void;
  cancelTargetRequest: LeaveRequest | null;
  cancelReason: string;
  setCancelReason: (reason: string) => void;
  processingCancel: boolean;
  onConfirm: () => Promise<void>;
}

export const LeaveCancelModal = memo(function LeaveCancelModal({
  isOpen,
  onClose,
  cancelTargetRequest,
  cancelReason,
  setCancelReason,
  processingCancel,
  onConfirm,
}: LeaveCancelModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !cancelTargetRequest) return null;

  const employeeName = getLeaveEmployeeName(cancelTargetRequest.employees);
  const canConfirm = cancelReason.trim().length > 0 && !processingCancel;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canConfirm) return;
    await onConfirm();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !processingCancel) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl gap-3 rounded-xl">
        <DialogTitle className="border-b border-border pb-3 pr-8 text-primary">{$ui("Void")}</DialogTitle>
        <DialogDescription>
          {$ui("Cancel the pending leave request for {{value0}}. It will remain in the list as Cancelled, and the requested days return to the balance.", { value0: employeeName })}
        </DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-sm">
            <span>{$ui("Reason for Voiding")}<span className="text-destructive"> *</span></span>
            <textarea
              rows={3}
              maxLength={4000}
              required
              disabled={processingCancel}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              className="block w-full rounded-md border border-input bg-card px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" disabled={processingCancel} onClick={onClose}>
              {$ui("Cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={!canConfirm}>
              {processingCancel ? $ui("Saving...") : $ui("Void")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
});
