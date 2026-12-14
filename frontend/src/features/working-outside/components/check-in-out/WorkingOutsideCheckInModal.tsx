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
  employeeId?: string | null;
  onClose: () => void;
  onCheckedIn: () => void | Promise<void>;
  showToast: (type: "success" | "error", message: string) => void;
}

const STEP_LABELS: [string, string, string] = ["Location", "Reason", "Confirm"];

function getPrimaryButtonLabel(
  finished: boolean,
  step: CheckInStep,
  submitting: boolean,
  checkout: boolean,
  $ui: ReturnType<typeof useAppUiText>,
): string {
  if (finished) return $ui("Done");
  if (step !== 3) return $ui("Continue");
  if (submitting) return checkout ? $ui("Checking out…") : $ui("Checking in…");
  return checkout ? $ui("Check Out") : $ui("Check In");
}

function getSuccessToastMessage(checkout: boolean, directCheckout: boolean): string {
  if (!checkout) return "Working Outside check-in recorded.";
  if (directCheckout) return "Outside checkout recorded. Your workday is complete.";
  return "Working Outside check-out recorded.";
}

function resolveDisplayCheckInTime(
  directCheckout: boolean,
  liveContext: OutsideCheckoutContext | null,
  checkedInAt?: string | null,
): string | undefined {
  if (directCheckout) {
    return liveContext?.clockIn ? `${liveContext.date} ${liveContext.clockIn}` : undefined;
  }
  return checkedInAt ? new Date(checkedInAt).toLocaleString() : undefined;
}

function getCheckoutDescription(directCheckout: boolean, hasClockIn: boolean): string {
  if (!directCheckout) {
    return "This ends your outside session and completes your workday for today.";
  }
  if (hasClockIn) {
    return "This checkout completes your workday using your existing check-in.";
  }
  return "This checkout closes today and records the day as an outside checkout.";
}

export function WorkingOutsideCheckInModal({ isOpen, employeeName, employeeCode, employeeId, onClose, onCheckedIn, showToast, checkout = false, checkoutRecordId, checkoutContext, checkedInAt }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [step, setStep] = useState<CheckInStep>(1);
  const [detail, setDetail] = useState("");
  const [tag, setTag] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const [liveContext, setLiveContext] = useState(checkoutContext || null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState('');
  useEffect(() => {
    if (!isOpen || !checkout || checkoutRecordId) {
      return;
    }
    let cancelled = false;
    setContextLoading(true);
    setContextError('');
    fetchOutsideCheckoutContext()
      .then((value) => {
        if (cancelled) {
          return;
        }
        setLiveContext(value);
        if (!value.canCheckOut) {
          const fallbackMessage = value.clockOut
            ? 'You have already checked out today.'
            : 'End your active outside session before finishing the workday.';
          setContextError(value.blockedReason || fallbackMessage);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setContextError(error.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setContextLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, checkout, checkoutRecordId]);
  const gps = useOutsideGpsCapture();
  const { submitting, uploadProgress, error: submitError, setError, checkIn, checkOut, finishDayOutside } = useOutsideCheckInOut();

  const reason = composeReason(tag, detail);

  // Reset to a clean first step every time the modal opens.
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setDetail(""); setTag("");
    setAttachment(null);
    setStepError(null);
    setAttachmentError(null);
    setFinished(false);
    setError(null);
    gps.reset();
  }, [isOpen]);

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
  const canContinue = canCompleteStep(step, state) && (!directCheckout || !contextLoading && !contextError)
    && (step !== 1 || !directCheckout || gps.location?.accuracy != null)
;

  const goNext = () => {
    if (!canContinue) {
      setStepError(
        step === 1
          ? "Capture a valid GPS location before continuing."
          : "Enter a reason for working outside before continuing.",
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

  const submitOutsideAction = async () => {
    if (!gps.location || !attachment) return null;
    const normalizedReason = normalizeReason(reason);
    if (!checkout) {
      return checkIn({
        location: gps.location,
        reason: normalizedReason,
        attachment,
        employeeCode,
        employeeId,
      });
    }
    if (checkoutRecordId) {
      return checkOut({
        location: gps.location,
        recordId: checkoutRecordId,
        reason: normalizedReason,
        attachment,
      });
    }
    return finishDayOutside({
      location: gps.location,
      reason: normalizedReason,
      attachment,
    });
  };

  const submit = async () => {
    const reasonError = validateReason(reason);
    if (reasonError) {
      setStep(2);
      setStepError(reasonError);
      return;
    }
    if (!gps.location || !attachment) return;
    if (directCheckout && (contextLoading || contextError || !liveContext?.canCheckOut)) return;
    const record = await submitOutsideAction();
    if (!record) return;
    showToast("success", getSuccessToastMessage(checkout, directCheckout));
    await onCheckedIn();
    setFinished(true);
  };

  const primaryLabel = getPrimaryButtonLabel(finished, step, submitting, checkout, $ui);
  const displayCheckInTime = resolveDisplayCheckInTime(directCheckout, liveContext, checkedInAt);
  const checkoutDescription = getCheckoutDescription(directCheckout, Boolean(liveContext?.clockIn));
  const isPrimaryDisabled =
    !finished &&
    (step < 3
      ? submitting || contextLoading || Boolean(contextError) || (step === 1 && gps.capturing && !gps.location)
      : submitting || !canContinue);

  const handlePrimaryClick = () => {
    if (finished) {
      close();
      return;
    }
    if (step < 3) {
      goNext();
      return;
    }
    void submit();
  };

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
                {directCheckout && !liveContext?.clockIn ? (
                  <p className="font-semibold">{$ui('No check-in today. This checkout records your day.')}</p>
                ) : (
                  <p className="font-semibold">{$ui('Checked in at')}: {displayCheckInTime || '—'}</p>
                )}
                <p>{$ui(checkoutDescription)}</p>
              </div>}
              {contextLoading && <output className="mb-3 block text-xs">{$ui('Loading attendance...')}</output>}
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
              </>}
              {step === 3 && (
                <ConfirmStep
                  checkout={checkout}
                  checkInTime={displayCheckInTime}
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
              onClick={handlePrimaryClick}
              disabled={isPrimaryDisabled}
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
