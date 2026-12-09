import { createPortal } from "react-dom";
import "./checkInAlert.css";
import { AlertIcon, CheckIcon, CloseIcon, PinIcon } from "./checkInAlertIcons";
import type { CheckInAlertProps } from "./checkInAlertTypes";
import { useCheckInAlert } from "./useCheckInAlert";
import { formatLate } from "./checkInAlertUtils";

export type { CheckInAlertProps, CheckInAlertVariant } from "./checkInAlertTypes";

const VARIANT_ICONS = {
  success: CheckIcon,
  reminder: PinIcon,
  error: AlertIcon,
};

export default function CheckInAlert({
  open,
  variant,
  title,
  location,
  lateMinutes,
  onTap,
  onClose,
  duration = 5000,
}: CheckInAlertProps) {
  const isSuccess = variant === "success";
  const { mounted, shown, paused, dragY, cardHandlers } = useCheckInAlert({
    open,
    duration,
    autoDismiss: isSuccess,
    onTap,
    onClose,
  });

  if (!mounted || typeof document === "undefined") return null;

  const Icon = VARIANT_ICONS[variant];
  const hasLate = typeof lateMinutes === "number" && lateMinutes > 0;

  return createPortal(
    <div className="cia-root">
      <div
        className="cia-card"
        data-variant={variant}
        data-state={shown ? "open" : "closed"}
        role="button"
        tabIndex={0}
        aria-live={isSuccess ? "polite" : "assertive"}
        style={dragY ? { transform: `translate3d(0, ${dragY}px, 0)`, transition: "none" } : undefined}
        {...cardHandlers}
      >
        <span className="cia-icon" aria-hidden="true">
          <Icon />
        </span>
        <span className="cia-body">
          <span className="cia-title">{title}</span>
          {location || hasLate ? (
            <span className="cia-detail">
              {location ? (
                <span className="cia-location">
                  <PinIcon />
                  <span className="cia-location-text">{location}</span>
                </span>
              ) : null}
              {hasLate ? <span className="cia-chip">Late {formatLate(lateMinutes)}</span> : null}
            </span>
          ) : null}
        </span>
        <span className="cia-arrow" aria-hidden="true">
          ›
        </span>
        <button
          type="button"
          className="cia-close"
          aria-label="Dismiss"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
        >
          <CloseIcon />
        </button>
        {isSuccess ? (
          <span
            className="cia-progress"
            aria-hidden="true"
            style={{
              animationDuration: `${duration}ms`,
              animationPlayState: paused ? "paused" : "running",
            }}
          />
        ) : null}
      </div>
    </div>,
    document.body
  );
}
