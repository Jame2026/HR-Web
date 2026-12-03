import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useCallback, type RefObject } from "react";

interface ScrollToTopButtonProps {
  scrollContainerRef?: RefObject<HTMLElement | null>;
  position?: "fixed" | "absolute";
}

const RADIUS = 25;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function ScrollToTopButton({ scrollContainerRef, position = "fixed" }: ScrollToTopButtonProps) {
  const $ui = useAppUiText();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef?.current;
    const scrollTop = container
      ? container.scrollTop
      : window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;
    const scrollRange = container
      ? container.scrollHeight - container.clientHeight
      : document.documentElement.scrollHeight - window.innerHeight;

    setVisible(scrollTop > 180);
    setProgress(scrollRange > 0 ? Math.min(100, Math.max(0, (scrollTop / scrollRange) * 100)) : 0);
  }, [scrollContainerRef]);

  useEffect(() => {
    const scrollTarget = scrollContainerRef?.current ?? window;
    scrollTarget.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    handleScroll();
    return () => {
      scrollTarget.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [handleScroll, scrollContainerRef]);

  const scrollToTop = () => {
    const scrollTarget = scrollContainerRef?.current ?? window;
    scrollTarget.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={$ui("Scroll back to top")}
      tabIndex={visible ? 0 : -1}
      title={$ui("Back to top")}
      className={`group ${position} right-4 bottom-20 z-50 hidden size-14 cursor-pointer select-none items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-[0_10px_30px_rgba(15,23,42,0.16),0_2px_8px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:text-slate-900 hover:shadow-[0_14px_34px_rgba(15,23,42,0.2),0_3px_10px_rgba(15,23,42,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-0 active:scale-95 sm:right-5 lg:right-8 lg:bottom-8 md:flex ${
        visible
          ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-4 scale-90 opacity-0"
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 56 56" className="absolute inset-0 size-full -rotate-90">
        <circle cx="28" cy="28" r={RADIUS} fill="none" strokeWidth="2" className="stroke-slate-200/70" />
        <circle
          cx="28"
          cy="28"
          r={RADIUS}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress / 100)}
          className="stroke-slate-700 transition-[stroke-dashoffset] duration-150"
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className="relative size-6 transition-transform duration-200 group-hover:-translate-y-0.5"
      >
        <path
          d="M6 10l6-6 6 6M12 4v16"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
