import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useOutsideGpsCapture } from "../../hooks/useOutsideGpsCapture";
import { useOutsideCheckInOut } from "../../hooks/useOutsideCheckInOut";
import { formatDuration, hasValidLocation } from "../../shared/checkInFlow";
import { GpsStep } from "./GpsStep";

interface Props {
  isOpen: boolean;
  recordId: string;
  reason?: string | null;
  checkedInAt?: string | null;
  onClose: () => void;
  onCheckedOut: () => void | Promise<void>;
  showToast: (type: "success" | "error", message: string) => void;
}

export function WorkingOutsideCheckOutModal({
  isOpen,
  recordId,
  reason,
  checkedInAt,
  onClose,
  onCheckedOut,
  showToast,
}: Props) {
  const $ui = useAppUiText();
  const gps = useOutsideGpsCapture();
  const { submitting, error: submitError, setError, checkOut } = useOutsideCheckInOut();
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmed(false);
    setError(null);
    gps.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const canSubmit = hasValidLocation(gps.location) && confirmed && !submitting;

  const submit = async () => {
    if (!gps.location) return;
    const record = await checkOut({ location: gps.location, recordId });
    if (!record) return;
    showToast("success", "Working Outside check-out recorded.");
    await onCheckedOut();
    onClose();
  };

  const duration = checkedInAt ? formatDuration(checkedInAt, new Date()) : "—";

  const content = (
    <div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-slate-950/40 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={() => !submitting && onClose()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="working-outside-checkout-title"
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:max-w-xl sm:rounded-2xl dark:bg-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
              {$ui("EMPLOYEE SELF-SERVICE / WORKING OUTSIDE")}
            </p>
            <h1 id="working-outside-checkout-title" className="mt-1 text-lg font-bold text-foreground sm:text-xl">
              {$ui("Working Outside Check Out")}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={$ui("Close")}
            className="shrink-0 cursor-pointer rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <dl className="overflow-hidden rounded-xl border border-border bg-white text-xs">
            <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2.5">
              <dt className="text-muted-foreground">{$ui("Checked in at")}</dt>
              <dd className="font-semibold text-foreground">
                {checkedInAt ? new Date(checkedInAt).toLocaleString() : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2.5">
              <dt className="text-muted-foreground">{$ui("Reason")}</dt>
              <dd className="text-right font-semibold text-foreground break-words">{reason || "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-muted-foreground">{$ui("Session duration so far")}</dt>
              <dd className="font-semibold text-foreground">{duration}</dd>
            </div>
          </dl>

          <GpsStep
            location={gps.location}
            capturing={gps.capturing}
            error={gps.error}
            onCapture={() => void gps.capture()}
          />

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={submitting}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#0284c7]"
            />
            <span className="text-xs text-foreground">
              {$ui("I confirm this Working Outside check-out is accurate. This ends the outside session. Daily attendance checkout is handled separately.")}
            </span>
          </label>

          {submitError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <i className="ri-error-warning-line mt-0.5 shrink-0" />
              <span>{$ui(submitError)}</span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer rounded-md border border-border px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
          >
            {$ui("Cancel")}
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!canSubmit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <span className="size-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {$ui("Submitting…")}
              </>
            ) : (
              <>
                <i className="ri-logout-box-line text-sm" />
                {$ui("Confirm Check Out")}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
