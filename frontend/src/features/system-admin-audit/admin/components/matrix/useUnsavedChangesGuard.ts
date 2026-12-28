import { useEffect } from "react";
import { confirmAction } from "@/shared/components/ui/confirmation";

/**
 * Asks before unsaved changes are lost by reloading, closing the tab or following a link.
 * The app uses BrowserRouter, so the browser Back button cannot be intercepted here.
 */
export function useUnsavedChangesGuard(dirty: boolean, message: string) {
  useEffect(() => {
    if (!dirty) return;
    let allowNextClick = false;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    const onClick = (event: MouseEvent) => {
      if (allowNextClick || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const next = new URL(anchor.href, window.location.href);
      if (next.origin !== window.location.origin || next.pathname === window.location.pathname) return;

      event.preventDefault();
      event.stopPropagation();
      void confirmAction({ message }).then((leave) => {
        if (!leave) return;
        if (!anchor.isConnected) {
          window.removeEventListener("beforeunload", onBeforeUnload);
          window.location.assign(next.href);
          return;
        }
        allowNextClick = true;
        anchor.click();
        allowNextClick = false;
      });
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, message]);
}
