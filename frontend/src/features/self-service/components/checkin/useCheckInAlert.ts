import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

const EXIT_ANIMATION_MS = 380;
const DISMISS_SWIPE_PX = 30;
const TAP_SLOP_PX = 6;

interface UseCheckInAlertOptions {
  open: boolean;
  duration: number;
  /** Only success alerts auto-dismiss. */
  autoDismiss: boolean;
  onTap?: () => void;
  onClose: () => void;
}

export interface CheckInAlertMotion {
  /** Stays true while the exit animation plays. */
  mounted: boolean;
  /** Drives the enter/exit data-state attribute. */
  shown: boolean;
  paused: boolean;
  dragY: number;
  cardHandlers: {
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
  };
}

export function useCheckInAlert({
  open,
  duration,
  autoDismiss,
  onTap,
  onClose,
}: UseCheckInAlertOptions): CheckInAlertMotion {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const [paused, setPaused] = useState(false);
  const [dragY, setDragY] = useState(0);

  const drag = useRef({ active: false, startX: 0, startY: 0, moved: 0, lastY: 0 });
  const hovered = useRef(false);
  const remaining = useRef(duration);

  // Keep the card mounted long enough to play the exit animation.
  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = window.requestAnimationFrame(() => setShown(true));
      return () => window.cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Every time the alert opens, the auto-dismiss budget starts over.
  useEffect(() => {
    if (!open) return;
    remaining.current = duration;
    setPaused(false);
  }, [open, duration]);

  useEffect(() => {
    if (!open || !mounted || !autoDismiss || paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => {
      remaining.current = 0;
      onClose();
    }, Math.max(0, remaining.current));
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [open, mounted, autoDismiss, paused, onClose]);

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

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
    if (dy <= -DISMISS_SWIPE_PX) {
      onClose();
      return;
    }
    if (moved < TAP_SLOP_PX) activate();
  };

  const handlePointerCancel = () => {
    drag.current.active = false;
    setDragY(0);
    setPaused(hovered.current);
  };

  const handleMouseEnter = () => {
    hovered.current = true;
    setPaused(true);
  };

  const handleMouseLeave = () => {
    hovered.current = false;
    setPaused(false);
  };

  return {
    mounted,
    shown,
    paused,
    dragY,
    cardHandlers: {
      onKeyDown: handleKeyDown,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
    },
  };
}
