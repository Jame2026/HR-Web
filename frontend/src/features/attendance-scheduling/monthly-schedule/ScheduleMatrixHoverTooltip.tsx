import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export interface HoveredCellState {
  empId: string;
  dateString: string;
  text: string;
  x: number;
  y: number;
  bottom?: number;
}

/**
 * Viewport-anchored hover tooltip for schedule matrix cells.
 * Portals to `document.body` and promotes to the browser Top Layer when available
 * so ancestor slide animations or sticky headers cannot offset or clip it.
 */
export function ScheduleMatrixHoverTooltip({ cell }: { cell: HoveredCellState }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (!el.matches(":popover-open")) el.showPopover();
    } catch {
      /* Ignore browsers without popover="hint" top-layer support */
    }
    return () => {
      try {
        if (el.matches(":popover-open")) el.hidePopover();
      } catch {
        /* ignore */
      }
    };
  }, []);

  if (typeof document === "undefined") return null;

  const flipBelow = cell.y < 44 && cell.bottom != null;
  const topPos = flipBelow ? (cell.bottom ?? cell.y) + 8 : cell.y - 8;
  const leftPos = typeof window !== "undefined" ? Math.max(64, Math.min(cell.x, window.innerWidth - 64)) : cell.x;

  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      {...({ popover: "hint" } as Record<string, string>)}
      style={{
        position: "fixed",
        left: `${leftPos}px`,
        top: `${topPos}px`,
        transform: flipBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
        pointerEvents: "none",
      }}
      className="inset-auto m-0 z-[60] border-0 bg-transparent p-0 overflow-visible"
    >
      <div className="relative bg-[#1E293B] text-white px-2.5 py-1 rounded-md text-[11px] font-semibold shadow-xl border border-slate-700 animate-in fade-in duration-75 whitespace-nowrap">
        {cell.text}
        <div
          className={`absolute left-1/2 -translate-x-1/2 border-4 border-transparent ${
            flipBelow ? "bottom-full border-b-[#1E293B]" : "top-full border-t-[#1E293B]"
          }`}
        />
      </div>
    </div>,
    document.body
  );
}
