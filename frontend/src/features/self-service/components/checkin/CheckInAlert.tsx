import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";

export type CheckInAlertVariant = "success" | "reminder" | "error";

export interface CheckInAlertProps {
  open: boolean;
  variant: CheckInAlertVariant;
  title: string;
  location?: string;
  lateMinutes?: number;
  onTap?: () => void;
  onClose: () => void;
  duration?: number;
}

/** 166 -> "2h 46m", 45 -> "45m", 120 -> "2h" */
export function formatLate(min: number): string {
  const total = Math.max(0, Math.round(min));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes}m`;
  if (!minutes) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Scrolls the element with `id` into view and flashes a light-blue ring around
 * it. Returns false when the element is not on the page.
 */
export function goToSection(id = "attendance"): boolean {
  if (typeof document === "undefined") return false;
  const element = document.getElementById(id);
  if (!element) return false;

  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });

  const ring = "0 0 0 3px rgba(125, 211, 252, 0.95)";
  if (typeof element.animate === "function") {
    element.animate(
      [
        { boxShadow: "0 0 0 0 rgba(125, 211, 252, 0)", offset: 0 },
        { boxShadow: ring, offset: 0.15 },
        { boxShadow: ring, offset: 0.65 },
        { boxShadow: "0 0 0 0 rgba(125, 211, 252, 0)", offset: 1 },
      ],
      { duration: 1400, easing: "ease-out" }
    );
  } else {
    const previous = element.style.boxShadow;
    element.style.boxShadow = ring;
    window.setTimeout(() => {
      element.style.boxShadow = previous;
    }, 1400);
  }
  return true;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v9" />
      <circle cx="12" cy="18.5" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const ALERT_CSS = `
.cia-root {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 6px);
  left: 0;
  right: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  padding: 0 10px;
  pointer-events: none;
}
.cia-card {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 380px;
  padding: 10px 10px 10px 12px;
  border: 1px solid rgba(125, 211, 252, 0.5);
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(30, 64, 175, 0.95) 0%, rgba(14, 42, 110, 0.96) 100%);
  box-shadow:
    0 12px 32px -10px rgba(56, 189, 248, 0.65),
    0 2px 10px rgba(2, 6, 23, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  color: #eff6ff;
  text-align: left;
  cursor: pointer;
  pointer-events: auto;
  touch-action: pan-y;
  transform: translate3d(0, calc(-100% - 24px), 0);
  opacity: 0;
  transition:
    transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 200ms ease;
}
.cia-card[data-state="open"] {
  transform: translate3d(0, 0, 0);
  opacity: 1;
}
.cia-card[data-state="closed"] {
  transform: translate3d(0, calc(-100% - 24px), 0);
  opacity: 0;
  transition:
    transform 300ms cubic-bezier(0.55, 0, 0.85, 0.2),
    opacity 240ms ease;
}
.cia-card:focus-visible {
  outline: 2px solid #7dd3fc;
  outline-offset: 3px;
}
.cia-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: #fff;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 2px 6px rgba(2, 6, 23, 0.3);
}
.cia-icon svg {
  width: 19px;
  height: 19px;
}
.cia-card[data-variant="success"] .cia-icon {
  background: linear-gradient(160deg, #4ade80, #16a34a);
}
.cia-card[data-variant="reminder"] .cia-icon {
  background: linear-gradient(160deg, #7dd3fc, #0ea5e9);
}
.cia-card[data-variant="error"] .cia-icon {
  background: linear-gradient(160deg, #f87171, #dc2626);
}
.cia-body {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}
.cia-title {
  display: block;
  overflow: hidden;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cia-card[data-variant="error"] .cia-title {
  white-space: normal;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.cia-detail {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.35;
  color: #bae6fd;
}
.cia-location {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
.cia-location svg {
  flex: none;
  width: 12px;
  height: 12px;
}
.cia-location-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cia-chip {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(252, 211, 77, 0.16);
  color: #fcd34d;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.cia-arrow {
  flex: none;
  color: rgba(186, 230, 253, 0.75);
  font-size: 20px;
  line-height: 1;
}
.cia-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #bae6fd;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.cia-close:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}
.cia-close:focus-visible {
  outline: 2px solid #7dd3fc;
  outline-offset: 2px;
}
.cia-close svg {
  width: 13px;
  height: 13px;
}
.cia-progress {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 2px;
  background: linear-gradient(90deg, #7dd3fc, #38bdf8);
  transform-origin: left center;
  animation-name: cia-progress;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}
@keyframes cia-progress {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}
@media (prefers-reduced-motion: reduce) {
  .cia-card,
  .cia-card[data-state="closed"] {
    transition: none;
  }
  .cia-progress {
    animation: none;
    transform: scaleX(1);
  }
}
`;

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
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const [paused, setPaused] = useState(false);
  const [dragY, setDragY] = useState(0);
  const drag = useRef({ active: false, startX: 0, startY: 0, moved: 0, lastY: 0 });
  const hovered = useRef(false);
  const remaining = useRef(duration);
  const isSuccess = variant === "success";

  // Keep the card mounted long enough to play the exit animation.
  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = window.requestAnimationFrame(() => setShown(true));
      return () => window.cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), 380);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Every time the alert opens, the auto-dismiss budget starts over.
  useEffect(() => {
    if (!open) return;
    remaining.current = duration;
    setPaused(false);
  }, [open, duration]);

  useEffect(() => {
    if (!open || !mounted || !isSuccess || paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => {
      remaining.current = 0;
      onClose();
    }, Math.max(0, remaining.current));
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [open, mounted, isSuccess, paused, onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const activate = useCallback(() => {
    onTap?.();
    onClose();
  }, [onTap, onClose]);

  const handleCardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      activate();
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      moved: 0,
      lastY: event.clientY,
    };
    setPaused(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const dy = event.clientY - drag.current.startY;
    const dx = event.clientX - drag.current.startX;
    drag.current.moved = Math.hypot(dx, dy);
    drag.current.lastY = event.clientY;
    setDragY(dy < 0 ? dy : Math.min(dy * 0.2, 12));
  };

  const handlePointerUp = () => {
    if (!drag.current.active) return;
    const dy = drag.current.lastY - drag.current.startY;
    const moved = drag.current.moved;
    drag.current.active = false;
    setDragY(0);
    setPaused(hovered.current);
    if (dy <= -30) {
      onClose();
      return;
    }
    if (moved < 6) activate();
  };

  const handlePointerCancel = () => {
    drag.current.active = false;
    setDragY(0);
    setPaused(hovered.current);
  };

  if (!mounted || typeof document === "undefined") return null;

  const Icon = variant === "success" ? CheckIcon : variant === "reminder" ? PinIcon : AlertIcon;

  return createPortal(
    <div className="cia-root">
      <style>{ALERT_CSS}</style>
      <div
        className="cia-card"
        data-variant={variant}
        data-state={shown ? "open" : "closed"}
        role="button"
        tabIndex={0}
        aria-live={isSuccess ? "polite" : "assertive"}
        style={dragY ? { transform: `translate3d(0, ${dragY}px, 0)`, transition: "none" } : undefined}
        onKeyDown={handleCardKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onMouseEnter={() => {
          hovered.current = true;
          setPaused(true);
        }}
        onMouseLeave={() => {
          hovered.current = false;
          setPaused(false);
        }}
      >
        <span className="cia-icon" aria-hidden="true">
          <Icon />
        </span>
        <span className="cia-body">
          <span className="cia-title">{title}</span>
          {location || (typeof lateMinutes === "number" && lateMinutes > 0) ? (
            <span className="cia-detail">
              {location ? (
                <span className="cia-location">
                  <PinIcon />
                  <span className="cia-location-text">{location}</span>
                </span>
              ) : null}
              {typeof lateMinutes === "number" && lateMinutes > 0 ? (
                <span className="cia-chip">Late {formatLate(lateMinutes)}</span>
              ) : null}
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
