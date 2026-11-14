import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect, memo } from "react";
import { verifyPrivacyPin } from "@/lib/privacyPin";

const PIN_LENGTH = 4;
const PIN_SLOTS = ["pin-digit-1", "pin-digit-2", "pin-digit-3", "pin-digit-4"];

interface PrivacyPinModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSuccess: () => void;
  readonly userEmail?: string | null;
  readonly title?: string;
  readonly description?: string;
}

function getDigitClass(error: boolean, digit: string): string {
  if (error) {
    return "border-rose-400 bg-rose-50/40 text-rose-600 dark:bg-rose-950/30 dark:border-rose-600";
  }
  if (digit) {
    return "border-primary bg-muted text-primary dark:text-sky-400 font-bold";
  }
  return "border-input bg-white text-foreground focus:border-primary focus:ring-1 focus:ring-primary";
}

export const PrivacyPinModal = memo(function PrivacyPinModal({
  isOpen,
  onClose,
  onSuccess,
  userEmail,
  title = "Privacy PIN Verification",
  description = "Enter your 4-digit security PIN to unmask confidential salary data.",
}: PrivacyPinModalProps) {
  const $ui = useAppUiText();
  const [digits, setDigits] = useState<string[]>(new Array(PIN_LENGTH).fill(""));
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setDigits(new Array(PIN_LENGTH).fill(""));
      setError(false);
      setShake(false);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 80);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDigitChange = (index: number, val: string) => {
    // Only accept numbers
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    const next = [...digits];
    // If pasted multiple digits
    if (clean.length > 1) {
      const pasted = clean.slice(0, PIN_LENGTH).split("");
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      const focusIndex = Math.min(pasted.length, PIN_LENGTH - 1);
      inputRefs.current[focusIndex]?.focus();
      checkPin(next.join(""));
      return;
    }

    next[index] = clean.at(-1)!;
    setDigits(next);
    setError(false);

    // Auto advance to next input
    if (index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else {
      // Completed last digit
      checkPin(next.join(""));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      } else {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "Enter") {
      checkPin(digits.join(""));
    }
  };

  const handleKeypadPress = (num: string) => {
    const firstEmptyIndex = digits.indexOf("");
    if (firstEmptyIndex !== -1) {
      handleDigitChange(firstEmptyIndex, num);
    }
  };

  const handleKeypadBackspace = () => {
    for (let i = PIN_LENGTH - 1; i >= 0; i--) {
      if (digits[i] !== "") {
        const next = [...digits];
        next[i] = "";
        setDigits(next);
        inputRefs.current[i]?.focus();
        break;
      }
    }
  };

  const checkPin = (enteredPin: string) => {
    if (enteredPin.length < PIN_LENGTH) return;
    const isValid = verifyPrivacyPin(enteredPin, userEmail);
    if (isValid) {
      onSuccess();
      onClose();
    } else {
      setError(true);
      setShake(true);
      setTimeout(() => {
        setDigits(new Array(PIN_LENGTH).fill(""));
        setShake(false);
        inputRefs.current[0]?.focus();
      }, 400);
    }
  };

  const isComplete = digits.every((d) => d !== "");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-100">
      <dialog
        ref={dialogRef}
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
        aria-labelledby="privacy-pin-title"
        aria-describedby="privacy-pin-description"
        className={`fixed inset-0 m-auto bg-white rounded-lg border border-border shadow-xl w-full max-w-[360px] overflow-hidden ${
          shake ? "animate-shake" : ""
        }`}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-400 flex items-center justify-center text-xs">
              <i aria-hidden="true" className="ri-shield-keyhole-line" />
            </div>
            <h3 id="privacy-pin-title" className="text-xs font-bold text-foreground">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={$ui("Close PIN verification")}
            className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 text-base leading-none cursor-pointer"
          >
            <i aria-hidden="true" className="ri-close-line" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5">
          <p id="privacy-pin-description" className="text-xs text-muted-foreground text-center mb-5">
            {description}
          </p>

          {/* 4 Digit Slots */}
          <div className="flex items-center justify-center gap-2.5 mb-4">
            {PIN_SLOTS.map((slotId, index) => {
              const digit = digits[index] ?? "";
              return (
                <input
                  key={slotId}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="password"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  aria-label={$ui("PIN digit {{value0}}", { value0: (index + 1) })}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`w-11 h-12 text-center text-lg font-bold font-mono rounded border transition-all focus:outline-none ${getDigitClass(error, digit)}`}
                />
              );
            })}
          </div>

          {/* Error Message */}
          {error && (
            <div role="alert" className="text-[11px] text-rose-500 font-medium text-center mb-3 flex items-center justify-center gap-1">
              <i aria-hidden="true" className="ri-error-warning-fill text-xs" />
              <span>{$ui("Incorrect PIN. Please try again.")}</span>
            </div>
          )}

          {/* Numeric Keypad for fast input */}
          <div className="grid grid-cols-3 gap-1.5 max-w-[220px] mx-auto my-3">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleKeypadPress(String(n))}
                className="h-10 rounded border border-border bg-muted text-xs font-semibold text-foreground hover:bg-accent active:bg-slate-200 transition-colors cursor-pointer select-none"
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDigits(new Array(PIN_LENGTH).fill(""))}
              className="h-10 rounded border border-border bg-muted text-[10px] font-medium text-muted-foreground hover:bg-accent transition-colors cursor-pointer select-none uppercase"
            >{$ui("Clear")}</button>
            <button
              type="button"
              onClick={() => handleKeypadPress("0")}
              className="h-10 rounded border border-border bg-muted text-xs font-semibold text-foreground hover:bg-accent active:bg-slate-200 transition-colors cursor-pointer select-none"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleKeypadBackspace}
              aria-label={$ui("Delete last PIN digit")}
              className="h-10 rounded border border-border bg-muted text-xs text-foreground hover:bg-accent active:bg-slate-200 transition-colors flex items-center justify-center cursor-pointer select-none"
            >
              <i aria-hidden="true" className="ri-delete-back-2-line" />
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-2.5 bg-muted border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-input text-xs font-medium text-foreground bg-white hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={() => checkPin(digits.join(""))}
            disabled={!isComplete}
            className="px-3.5 py-1.5 rounded bg-primary hover:bg-[#1b2d5e] text-primary-foreground text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer shadow-xs"
          >{$ui("Unlock")}</button>
        </div>
      </dialog>
    </div>
  );
});
