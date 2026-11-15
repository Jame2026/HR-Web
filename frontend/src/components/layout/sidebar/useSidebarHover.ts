import { useCallback, useEffect, useRef, useState } from "react";

/** Keep short pointer boundary changes from making the rail flicker. */
export function useSidebarHover() {
  const [hovered, setHovered] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  const close = useCallback(() => {
    clearCloseTimer();
    setHovered(false);
  }, [clearCloseTimer]);

  useEffect(() => {
    window.addEventListener("blur", close);
    return () => {
      clearCloseTimer();
      window.removeEventListener("blur", close);
    };
  }, [clearCloseTimer, close]);

  return {
    hovered,
    onPointerEnter: (event: { pointerType: string }) => {
      if (event.pointerType === "touch") return;
      clearCloseTimer();
      setHovered(true);
    },
    onPointerLeave: () => {
      clearCloseTimer();
      closeTimer.current = setTimeout(close, 140);
    },
    onPointerCancel: close,
  };
}
