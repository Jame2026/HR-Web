import { useEffect, useId, useLayoutEffect, useRef, useState, type SubmitEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { LeaveFormHeader } from "./LeaveFormHeader";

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
}: Readonly<LeaveFormShellProps>) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const internalFormScrollRef = useRef<HTMLFormElement>(null);
  const scrollRef = formScrollRef ?? internalFormScrollRef;
  const onBackRef = useRef(onBack);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const transitionsOn = useDeferredTransitions();
  onBackRef.current = onBack;

  useEffect(() => {
    if (isEmbedded) return;
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isEmbedded]);

  useEffect(() => {
    if (isEmbedded || !hideMobileDrawerTab) return;
    document.body.classList.add("create-leave-page-open");
    return () => document.body.classList.remove("create-leave-page-open");
  }, [isEmbedded, hideMobileDrawerTab]);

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
    const focusFrame = requestAnimationFrame(() => dialogRef.current?.focus());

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
          <LeaveFormHeader title={title} mobileTitle={mobileTitle} detailHeader={detailHeader} titleId={titleId} onBack={onBack} isSuperAdmin={isSuperAdmin} formMode={formMode} />
          <form aria-labelledby={titleId} onSubmit={onSubmit} className="w-full space-y-4 px-6 py-4 sm:px-8 sm:py-5">
            {children}
          </form>
        </div>
      </div>
    );
  }

  let leftOffset = 0;
  if (!isMobile) leftOffset = collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;
  const modalContent = (
    <>
      <div aria-hidden="true" className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-[#f3f5f7] dark:bg-slate-950" />
      <dialog
        ref={dialogRef}
        open
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 m-0 flex w-auto max-w-none flex-col overflow-hidden border-l border-border bg-[#f3f5f7] p-0 dark:bg-slate-950 font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""} ${pageClassName || ""}`}
        style={{ left: leftOffset }}
      >
        <LeaveFormHeader title={title} mobileTitle={mobileTitle} detailHeader={detailHeader} titleId={titleId} onBack={onBack} isSuperAdmin={isSuperAdmin} formMode={formMode} />
        <form
          ref={scrollRef}
          aria-labelledby={titleId}
          onSubmit={onSubmit}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-transparent px-6 py-4 pb-[calc(4rem+var(--bottom-nav-height)+var(--bottom-nav-offset)+env(safe-area-inset-bottom,0px)+16px)] sm:px-8 sm:py-5 md:pb-5"
        >
          <div className="mx-auto w-full max-w-[1600px] space-y-5">{children}</div>
        </form>
        <ScrollToTopButton scrollContainerRef={scrollRef} position="absolute" />
      </dialog>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
