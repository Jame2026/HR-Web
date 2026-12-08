import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOutsideGpsCapture } from "../../hooks/useOutsideGpsCapture";
import { useOutsideCheckInOut } from "../../hooks/useOutsideCheckInOut";
import {
  canCompleteStep,
  composeReason,
  normalizeReason,
  validateReason,
  type CheckInStep,
} from "../../shared/checkInFlow";
import { StepProgress } from "./StepProgress";
import { GpsStep } from "./GpsStep";
import { ReasonStep } from "./ReasonStep";
import { fetchOutsideCheckoutContext, type OutsideCheckoutContext } from '../../services/outsideWorkService';
import { ConfirmStep } from "./ConfirmStep";

interface Props {
  isOpen: boolean;
  employeeName: string;
  checkout?: boolean; checkoutRecordId?: string; checkoutContext?: OutsideCheckoutContext | null; checkedInAt?: string | null;
  /** Employee code lets the backend create the session atomically with the check-in. */
  employeeCode?: string | null;
  onClose: () => void;
  onCheckedIn: () => void | Promise<void>;
  showToast: (type: "success" | "error", message: string) => void;
}

const STEP_LABELS: [string, string, string] = ["Location", "Reason", "Confirm"];

export function WorkingOutsideCheckInModal({ isOpen, employeeName, employeeCode, onClose, onCheckedIn, showToast, checkout = false, checkoutRecordId, checkoutContext, checkedInAt }: Props) {
  const $ui = useAppUiText();
  const [step, setStep] = useState<CheckInStep>(1);
  const [detail, setDetail] = useState("");
  const [tag, setTag] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const [earlyReason, setEarlyReason] = useState('');
  const [liveContext, setLiveContext] = useState(checkoutContext || null);
  const [contextLoading, setContextLoading] = useState(false), [contextError, setContextError] = useState('');
  useEffect(() => {
    if (!isOpen || !checkout || checkoutRecordId) return;
    let cancelled = false; setContextLoading(true); setContextError('');
    fetchOutsideCheckoutContext().then(value => {
      if (cancelled) return; setLiveContext(value);
      if (!value.canCheckOut) setContextError(value.blockedReason || (value.clockOut ? 'You have already checked out today.' : value.clockIn ? 'End your active outside session before finishing the workday.' : 'Check in for today before checking out outside.'));
    }).catch(error => { if (!cancelled) setContextError(error.message); }).finally(() => { if (!cancelled) setContextLoading(false); });
    return () => { cancelled = true; };
  }, [isOpen, checkout, checkoutRecordId]);
  const gps = useOutsideGpsCapture();
  const { submitting, uploadProgress, error: submitError, setError, checkIn, checkOut, finishDayOutside } = useOutsideCheckInOut();

  const reason = composeReason(tag, detail);

  // Reset to a clean first step every time the modal opens.
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setDetail(""); setTag(""); setEarlyReason("");
    setAttachment(null);
    setStepError(null);
    setAttachmentError(null);
    setFinished(false);
    setError(null);
    gps.reset();
    // gps.reset is stable; re-running on its identity would clear in-progress captures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Capture on open so the employee lands on a ready location instead of an empty box.
  const autoCapture = useRef(false);
  useEffect(() => {
    if (!isOpen) { autoCapture.current = false; return; }
    if (autoCapture.current) return;
    autoCapture.current = true;
    void gps.capture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const state = { location: gps.location, reason, attachment };
  const directCheckout = checkout && !checkoutRecordId;
  const reasonRequired = directCheckout && !!liveContext?.earlyReasonRequired;
  const canContinue = canCompleteStep(step, state) && (!directCheckout || !contextLoading && !contextError)
    && (step !== 1 || !directCheckout || gps.location?.accuracy != null)
    && (step !== 2 || !reasonRequired || !!earlyReason.trim());

  const goNext = () => {
    if (!canContinue) {
      setStepError(
        step === 1
          ? "Capture a valid GPS location before continuing."
          : reasonRequired && !earlyReason.trim() ? "Enter an early checkout reason before continuing." : "Enter a reason for working outside before continuing.",
      );
      return;
    }
    setStepError(null);
    setStep((prev) => (prev < 3 ? ((prev + 1) as CheckInStep) : prev));
  };

  const goBack = () => {
    setStepError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as CheckInStep) : prev));
  };

  const close = useCallback(() => {
    if (submitting) return;
    onClose();
  }, [submitting, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, close]);

  if (!isOpen || typeof document === "undefined") return null;

  const submit = async () => {
    const reasonError = validateReason(reason);
    if (reasonError) {
      setStep(2);
      setStepError(reasonError);
      return;
    }
    if (!gps.location || !attachment) return;
    if (directCheckout && (contextLoading || contextError || !liveContext?.canCheckOut)) return;
    if (reasonRequired && !earlyReason.trim()) { setStep(2); setStepError('Enter an early checkout reason.'); return; }
    const record = checkout ? checkoutRecordId
      ? await checkOut({ location: gps.location, recordId: checkoutRecordId, reason: normalizeReason(reason), attachment })
      : await finishDayOutside({ location: gps.location, reason: normalizeReason(reason), attachment, earlyReason })
      : await checkIn({
      location: gps.location,
      reason: normalizeReason(reason),
      attachment,
      employeeCode,
    });
    if (!record) return;
    showToast("success", checkout ? directCheckout ? "Outside checkout recorded. Your workday is complete." : "Working Outside check-out recorded." : "Working Outside check-in recorded.");
    await onCheckedIn();
    setFinished(true);
  };

  const primaryLabel = finished
    ? $ui("Done")
    : step === 3
      ? submitting
        ? checkout ? $ui("Checking out…") : $ui("Checking in…")
        : checkout ? $ui("Check Out") : $ui("Check In")
      : $ui("Continue");

  const content = (
    <div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-slate-950/40 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={close}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="working-outside-checkin-title"
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:max-w-[420px] sm:rounded-2xl dark:bg-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-4">
          <h1 id="working-outside-checkin-title" className="min-w-0 truncate text-lg font-semibold text-foreground">
            {$ui(checkout ? "Working Outside Check Out" : "Working Outside")}
          </h1>
          <button
            type="button"
            onClick={close}
            disabled={submitting}
            aria-label={$ui("Close")}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-border bg-white text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50 dark:bg-card"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {!finished && (
          <div className="px-5 pb-1">
            <StepProgress current={step} labels={STEP_LABELS} />
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
          {finished ? (
            <div className="pt-10 text-center">
              <span
                aria-hidden="true"
                className="mx-auto mb-3.5 grid size-20 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <i className="ri-check-line text-4xl" />
              </span>
              <h2 className="text-[17px] font-semibold text-foreground">
                {$ui(checkout ? "Checked out" : "Checked in")}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          ) : (
            <>
              {checkout && <div className="mb-4 space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-xs">
                <p className="font-semibold">{$ui('Checked in at')}: {directCheckout ? liveContext?.clockIn ? `${liveContext.date} ${liveContext.clockIn}` : '—' : checkedInAt ? new Date(checkedInAt).toLocaleString() : '—'}</p>
                <p>{$ui(directCheckout ? 'This checkout completes your workday using your existing check-in.' : 'This ends your outside session. Daily attendance checkout is handled separately.')}</p>
              </div>}
              {contextLoading && <p role="status" className="mb-3 text-xs">{$ui('Loading attendance...')}</p>}
              {contextError && <p role="alert" className="mb-3 text-xs text-destructive">{$ui(contextError)}</p>}
              {step === 1 && (
                <GpsStep
                  checkout={checkout}
                  location={gps.location}
                  capturing={gps.capturing}
                  error={gps.error}
                  onCapture={() => {
                    setStepError(null);
                    void gps.capture();
                  }}
                />
              )}
              {step === 2 && <>
                <ReasonStep
                  checkout={checkout}
                  detail={detail}
                  tag={tag}
                  onDetailChange={(value) => {
                    setDetail(value);
                    setStepError(null);
                  }}
                  onTagChange={(value) => {
                    setTag(value);
                    setStepError(null);
                  }}
                  error={stepError}
                />
                {directCheckout && <label className="mt-4 block space-y-1 text-xs"><span>{$ui('Early Checkout Reason')}{reasonRequired && <span className="text-destructive"> *</span>}</span><textarea aria-label={$ui('Early Checkout Reason')} required={reasonRequired} maxLength={1000} rows={2} value={earlyReason} onChange={event => setEarlyReason(event.target.value)} className="w-full rounded-md border border-input bg-white p-3" /><span className="block text-muted-foreground">{$ui('Required when finishing before your shift ends.')}</span></label>}
              </>}
              {step === 3 && (
                <ConfirmStep
                  checkout={checkout}
                  checkInTime={directCheckout ? liveContext?.clockIn ? `${liveContext.date} ${liveContext.clockIn}` : undefined : checkedInAt ? new Date(checkedInAt).toLocaleString() : undefined}
                  employeeName={employeeName}
                  location={gps.location}
                  reason={reason}
                  attachment={attachment}
                  attachmentError={attachmentError || stepError}
                  onAttachment={setAttachment}
                  onRejectAttachment={setAttachmentError}
                  onEditStep={(target) => {
                    setStepError(null);
                    setStep(target);
                  }}
                  disabled={submitting}
                />
              )}

              {step === 1 && stepError && (
                <p role="alert" className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {$ui(stepError)}
                </p>
              )}
              {submitError && (
                <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  <i className="ri-error-warning-line mt-0.5 shrink-0" />
                  <span>{$ui(submitError)}</span>
                </p>
              )}
              {uploadProgress && (
                <p className="mt-3 text-xs font-medium text-primary">{uploadProgress}</p>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5">
          <div className="flex items-center gap-2.5">
            {!finished && step > 1 && (
              <button
                type="button"
                onClick={goBack}
                disabled={submitting}
                aria-label={$ui("Back")}
                className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-white text-foreground transition-colors hover:bg-accent disabled:opacity-50 dark:bg-card"
              >
                <i className="ri-arrow-left-line text-lg" />
              </button>
            )}
            <button
              type="button"
              onClick={finished ? close : step < 3 ? goNext : () => void submit()}
              disabled={finished ? false : step < 3
                ? submitting || contextLoading || !!contextError || (step === 1 && gps.capturing && !gps.location)
                : submitting || !canContinue}
              className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting && step === 3 && (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
