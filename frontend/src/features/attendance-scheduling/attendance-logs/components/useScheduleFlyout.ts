import { useEffect, useRef, useState } from "react";

export function useScheduleFlyout(position: { x: number; y: number }, close: () => void) {
  const [active, setActive] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => clearTimeout(timer.current);
  function hover(label: string) {
    cancel();
    timer.current = setTimeout(() => setActive(label), active ? 230 : 90);
  }
  useEffect(() => {
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-schedule-panel]")) return;
      close();
    };
    window.addEventListener("scroll", dismiss, true);
    return () => window.removeEventListener("scroll", dismiss, true);
  }, [close]);

  return {
    anchor: { left: position.x, top: position.y },
    submenu: (label: string) => ({
      open: active === label,
      onOpenChange: (open: boolean) => setActive(current => {
        if (open) return label;
        return current === label ? "" : current;
      }),
    }),
    hover,
    cancel,
    focus: (label: string) => {
      cancel();
      setActive(label);
    },
  };
}
