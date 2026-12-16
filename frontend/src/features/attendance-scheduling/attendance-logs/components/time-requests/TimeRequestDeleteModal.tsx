import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState, type FormEvent } from "react";
import type { TimeRequest } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface TimeRequestDeleteModalProps {
  isOpen: boolean;
  /** The request to delete; leave null and set count for a bulk delete. */
  request: TimeRequest | null;
  /** Number of selected requests for a bulk delete. */
  count?: number;
  isActioning: boolean;
  onClose: () => void;
  /** Receives the required reason, kept in the audit log and shown in the Recycle Bin. */
  onConfirm: (reason: string) => void;
}

/**
 * Asks why a time request is deleted. Deleted requests go to the Recycle Bin with their status kept,
 * so a restore brings them back as they were.
 */
export const TimeRequestDeleteModal = memo(function TimeRequestDeleteModal({
  isOpen,
  request,
  count = 1,
  isActioning,
  onClose,
  onConfirm,
}: TimeRequestDeleteModalProps) {
  const $ui = useAppUiText();
  const [reason, setReason] = useState("");
  useEffect(() => { if (isOpen) setReason(""); }, [isOpen, request]);
  if (!isOpen || (!request && count < 1)) return null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason.trim() || isActioning) return;
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl border border-border max-w-md w-full p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-600 flex items-center justify-center shrink-0">
            <i className="ri-delete-bin-line text-lg" />
          </div>
          <div>
            <h3 className="font-bold text-foreground text-sm">
              {request ? $ui("Delete Time Request") : $ui("Delete {{value0}} Time Requests", { value0: count })}
            </h3>
            <p className="text-xs text-muted-foreground">{$ui("It moves to the Recycle Bin with its status kept, so restoring it brings it back as it was.")}</p>
          </div>
        </div>
        {request && (
          <p className="text-xs text-foreground">{$ui("Are you sure you want to delete the time request for")}{" "}
            <strong className="text-foreground">
              {$ui(getAttendanceEmployeeName(request.employees))}
            </strong>{" "}{$ui("on")} {request.date}?
          </p>
        )}
        <label className="block space-y-1.5 text-xs">
          <span className="font-semibold text-foreground">{$ui("Reason for Deleting")}<span className="text-destructive"> *</span></span>
          <textarea
            rows={3}
            maxLength={2000}
            required
            autoFocus
            disabled={isActioning}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="block w-full rounded-lg border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isActioning}
            className="px-3.5 py-1.5 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-accent cursor-pointer disabled:opacity-50"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={isActioning || !reason.trim()}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            {isActioning ? $ui("Deleting...") : $ui("Delete")}
          </button>
        </div>
      </form>
    </div>
  );
});
