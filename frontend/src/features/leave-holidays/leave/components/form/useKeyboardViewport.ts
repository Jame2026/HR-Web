import { useEffect, type RefObject } from "react";

const FIELD_SELECTOR = "input, select, textarea";
const FIELD_GAP = 12;

function revealFocusedField(scroller: HTMLElement | null) {
  const field = document.activeElement;
  if (!scroller || !field?.matches(FIELD_SELECTOR) || !scroller.contains(field)) return;
  const area = scroller.getBoundingClientRect();
  const rect = field.getBoundingClientRect();
  const top = area.top + FIELD_GAP;
  const bottom = area.bottom - parseFloat(getComputedStyle(scroller).paddingBottom) - FIELD_GAP;
  if (rect.top < top || rect.height > bottom - top) scroller.scrollTop += rect.top - top;
  else if (rect.bottom > bottom) scroller.scrollTop += rect.bottom - bottom;
}

export function useKeyboardViewport(
  panelRef: RefObject<HTMLElement | null>, scrollRef: RefObject<HTMLElement | null>, enabled: boolean,
) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const panel = panelRef.current;
    if (!enabled || !viewport || !panel) return;
    let frame = 0;
    let lastHeight = viewport.height;

    const clear = () => {
      panel.style.removeProperty("--leave-form-viewport-height");
      panel.style.removeProperty("--leave-form-viewport-top");
    };
    const sync = () => {
      if (viewport.scale > 1.01) return clear();
      panel.style.setProperty("--leave-form-viewport-height", `${viewport.height}px`);
      panel.style.setProperty("--leave-form-viewport-top", `${Math.max(0, viewport.offsetTop)}px`);
      if (viewport.height < lastHeight) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => revealFocusedField(scrollRef.current));
      }
      lastHeight = viewport.height;
    };

    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      clear();
    };
  }, [panelRef, scrollRef, enabled]);
}
