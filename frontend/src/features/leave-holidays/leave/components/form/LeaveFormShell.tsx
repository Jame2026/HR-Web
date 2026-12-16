import { useEffect, useId, useLayoutEffect, useRef, useState, type SubmitEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { LeaveFormHeader } from "./LeaveFormHeader";

/** The global bar is 3.5rem tall on mobile and 5rem from `md` up; the overlay starts below it. */
const PANEL_TOP = "top-[calc(3.5rem+env(safe-area-inset-top,0px))] md:top-[calc(5rem+env(safe-area-inset-top,0px))]";

interface LeaveFormShellProps {
  children: ReactNode;
  onBack: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
  isEmbedded?: boolean;
  formScrollRef?: RefObject<HTMLFormElement | null>;
  title?: string;
  mobileTitle?: string;
  detailHeader?: boolean;
  pageClassName?: string;
  hideMobileDrawerTab?: boolean;
  formId?: string;
  headerRight?: ReactNode;
}

export function LeaveFormShell({
  children,
  onBack,
  onSubmit,
  isSuperAdmin,
  formMode = "self",
  isEmbedded = false,
  formScrollRef,
  title,
  mobileTitle,
  detailHeader = false,
  pageClassName,
  hideMobileDrawerTab = false,
  formId,
  headerRight,
}: Readonly<LeaveFormShellProps>) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const internalFormScrollRef = useRef<HTMLFormElement>(null);
  const scrollRef = formScrollRef ?? internalFormScrollRef;
  const onBackRef = useRef(onBack);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const [sidebarWidth, setSidebarWidth] = useState(() => (window.innerWidth < SIDEBAR_BREAKPOINT ? 0 : (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded)));
  const transitionsOn = useDeferredTransitions();
  onBackRef.current = onBack;

  useEffect(() => {
    if (isEmbedded) return;
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isEmbedded]);

  // Track the sidebar's real rendered width (it expands on hover even when collapsed),
  // so the panel slides aside instead of covering the expanded rail.
  useEffect(() => {
    if (isEmbedded) return;
    const sidebar = document.getElementById("workspace-sidebar");
    if (!sidebar) return;
    const update = () => {
      setSidebarWidth(window.innerWidth < SIDEBAR_BREAKPOINT ? 0 : (sidebar.offsetWidth || (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(sidebar);
    return () => observer.disconnect();
  }, [collapsed, isEmbedded]);

  useLayoutEffect(() => {
    if (isEmbedded || !hideMobileDrawerTab) return;
    document.body.classList.add("create-leave-page-open");
    return () => document.body.classList.remove("create-leave-page-open");
  }, [isEmbedded, hideMobileDrawerTab]);

  // iOS only honours a scroll lock set on the root element, so `body` alone is not enough.
  useLayoutEffect(() => {
    if (isEmbedded) return;
    const root = document.documentElement;
    root.classList.add("leave-form-open");
    return () => root.classList.remove("leave-form-open");
  }, [isEmbedded]);

  // Track the visual viewport so the on-screen keyboard shortens the panel
  // instead of burying its last fields and action bar.
  useEffect(() => {
    if (isEmbedded) return;
    const viewport = window.visualViewport;
    const panel = panelRef.current;
    if (!viewport || !panel) return;

    const syncViewportHeight = () => {
      panel.style.setProperty("--leave-form-viewport-height", `${viewport.height}px`);
    };
    syncViewportHeight();
    viewport.addEventListener("resize", syncViewportHeight);

    return () => {
      viewport.removeEventListener("resize", syncViewportHeight);
      panel.style.removeProperty("--leave-form-viewport-height");
    };
  }, [isEmbedded]);

  useLayoutEffect(() => {
    if (isEmbedded) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBackRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    const focusFrame = requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));

    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isEmbedded]);

  if (isEmbedded) {
    return (
      <div className="w-full pb-6 font-sans">
        <div className="mx-auto w-full overflow-hidden border border-border bg-white dark:bg-card shadow-xs sm:my-5 sm:max-w-6xl sm:rounded-2xl">
          <LeaveFormHeader title={title} mobileTitle={mobileTitle} detailHeader={detailHeader} titleId={titleId} onBack={onBack} isSuperAdmin={isSuperAdmin} formMode={formMode} headerRight={headerRight} />
          <form id={formId} aria-labelledby={titleId} onSubmit={onSubmit} className="w-full space-y-4 px-6 py-4 sm:px-8 sm:py-5">
            {children}
          </form>
        </div>
      </div>
    );
  }

  const leftOffset = isMobile ? 0 : sidebarWidth;
  const modalContent = (
    <>
      {/* Runs to the floor so no page content shows beside the dock, but stays
          under the dock's own z-index of 50 so the dock remains visible. */}
      <div aria-hidden="true" className={`fixed ${PANEL_TOP} left-0 right-0 bottom-0 z-[45] bg-[#f3f5f7] dark:bg-slate-950`} />
      {/* A plain div, not <dialog>: the UA sets `height: fit-content` on dialogs, which
          stops the flex column below from ever bounding the scrollable form. */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`change-status-form leave-form-panel fixed ${PANEL_TOP} right-0 z-[60] flex flex-col overflow-hidden border-l border-border bg-[#f3f5f7] dark:bg-slate-950 font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""} ${pageClassName || ""}`}
        style={{ left: leftOffset }}
      >
        <LeaveFormHeader title={title} mobileTitle={mobileTitle} detailHeader={detailHeader} titleId={titleId} onBack={onBack} isSuperAdmin={isSuperAdmin} formMode={formMode} headerRight={headerRight} />
        <form
          id={formId}
          ref={scrollRef}
          aria-labelledby={titleId}
          onSubmit={onSubmit}
          className="leave-form-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain bg-transparent px-6 py-4 pb-20 sm:px-8 sm:py-5 md:pb-5"
        >
          <div className="mx-auto w-full max-w-[1600px] space-y-5">{children}</div>
        </form>
        <ScrollToTopButton scrollContainerRef={scrollRef} position="absolute" />
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
