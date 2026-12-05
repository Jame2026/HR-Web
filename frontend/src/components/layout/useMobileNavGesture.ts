import { useCallback, useEffect, useRef, useState, type PointerEvent, type MouseEvent } from "react";

interface Preview { position: number; index: number }
interface Gesture {
  id: number;
  startX: number;
  startY: number;
  x: number;
  element: HTMLElement;
  inset: number;
  active: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

/** A tap keeps native link behavior; a hold/drag previews and selects on release. */
export function useMobileNavGesture(count: number, onActivate: (index: number) => void) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const lastPosition = useRef(0);
  const suppressClick = useRef(false);
  const activate = useRef(onActivate);
  activate.current = onActivate;

  const reset = useCallback((publish = true) => {
    const current = gesture.current;
    gesture.current = null;
    if (current?.active) suppressClick.current = true;
    if (current?.timer !== null && current?.timer !== undefined) clearTimeout(current.timer);
    if (current?.element.hasPointerCapture(current.id)) current.element.releasePointerCapture(current.id);
    if (publish) setPreview(null);
  }, []);

  useEffect(() => {
    reset();
    const cancel = () => reset();
    window.addEventListener("blur", cancel);
    return () => {
      reset(false);
      window.removeEventListener("blur", cancel);
    };
  }, [count, reset]);

  // The track sits inside the nav's own padding, so each slot starts after the
  // inline padding rather than at the border box.
  const positionAt = (current: Gesture, x: number): Preview => {
    const bounds = current.element.getBoundingClientRect();
    const width = (bounds.width - current.inset * 2) / count;
    const offset = (x - bounds.left - current.inset) / width;
    return {
      // The pill spans one slot, so it is centred by shifting half a slot back.
      position: Math.max(0, Math.min(count - 1, offset - 0.5)),
      index: Math.max(0, Math.min(count - 1, Math.floor(offset))),
    };
  };

  const begin = (current: Gesture) => {
    if (gesture.current !== current) return;
    current.active = true;
    if (current.timer !== null) clearTimeout(current.timer);
    current.timer = null;
    current.element.setPointerCapture(current.id);
    const next = positionAt(current, current.x);
    lastPosition.current = next.position;
    setPreview(next);
  };

  return {
    preview,
    position: preview?.position ?? lastPosition.current,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary || event.button !== 0 || gesture.current) return;
        suppressClick.current = false;
        const element = event.currentTarget;
        const styles = window.getComputedStyle(element);
        const current: Gesture = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          x: event.clientX,
          element,
          // clientLeft is the border, which also offsets the grid track.
          inset: element.clientLeft + (parseFloat(styles.paddingLeft) || 0),
          active: false,
          timer: null,
        };
        gesture.current = current;
        current.timer = setTimeout(() => begin(current), 180);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const current = gesture.current;
        if (!current || current.id !== event.pointerId) return;
        const dx = Math.abs(event.clientX - current.startX);
        const dy = Math.abs(event.clientY - current.startY);
        if (!current.active && dy > 8 && dy > dx) { reset(); return; }
        current.x = event.clientX;
        if (!current.active && dx > 6) begin(current);
        if (current.active) {
          event.preventDefault();
          const next = positionAt(current, event.clientX);
          lastPosition.current = next.position;
          setPreview(next);
        }
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const current = gesture.current;
        if (!current || current.id !== event.pointerId) return;
        const bounds = current.element.getBoundingClientRect();
        const inside = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top - 20 && event.clientY <= bounds.bottom + 20;
        const index = positionAt(current, event.clientX).index;
        const wasActive = current.active;
        reset();
        if (wasActive) {
          event.preventDefault();
          suppressClick.current = true;
          if (inside) activate.current(index);
        }
      },
      onPointerLeave: () => { if (!gesture.current?.active) reset(); },
      onPointerCancel: (event: PointerEvent<HTMLElement>) => { if (gesture.current?.id === event.pointerId) reset(); },
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => { if (event.target === event.currentTarget && gesture.current?.id === event.pointerId) reset(); },
      onContextMenu: (event: MouseEvent<HTMLElement>) => { if (gesture.current) event.preventDefault(); },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
      onKeyDown: (event: { key: string }) => { if (event.key === "Escape") reset(); },
    },
  };
}
