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
    <div className="fixed inset-0 z-[1000] flex items-center justify-center sm:justify-end sm:pr-[clamp(16px,3vw,48px)] bg-slate-900/50 backdrop-blur-[2px] p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
          {$ui("Confirm action")}
        </div>
        <h3 className="text-base font-semibold text-foreground">
          {request ? $ui("Delete this record?") : $ui("Delete {{value0}} records?", { value0: count })}
        </h3>
        <p className="mt-2 break-words text-sm leading-6 text-muted-foreground">
          {request
            ? `${$ui("Are you sure you want to delete the time request for")} ${$ui(getAttendanceEmployeeName(request.employees))} ${$ui("on")} ${request.date}?`
            : $ui("It moves to the Recycle Bin with its status kept, so restoring it brings it back as it was.")}
        </p>
        <label className="mt-4 block space-y-1.5 text-xs">
          <span className="font-semibold text-foreground">{$ui("Reason for Deleting")}<span className="text-destructive"> *</span></span>
          <textarea
            rows={3}
            maxLength={2000}
            required
            autoFocus
            disabled={isActioning}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="mt-6 flex gap-2 max-[360px]:flex-col">
          <button
            type="button"
            onClick={onClose}
            disabled={isActioning}
            className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={isActioning || !reason.trim()}
            className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >
            {isActioning ? $ui("Deleting...") : $ui("Delete")}
          </button>
        </div>
      </form>
    </div>
  );
});
