import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useCallback } from "react";

export default function ScrollToTopButton() {
  const $ui = useAppUiText();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleScroll = useCallback(() => {
    const scrollTop =
      window.scrollY ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0;

    const scrollHeight =
      document.documentElement.scrollHeight - document.documentElement.clientHeight;

    const scrollPercent = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
    setProgress(Math.min(100, Math.max(0, scrollPercent)));
    setVisible(scrollTop > 180);
  }, []);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // SVG circle calculations for circumference (radius = 20)
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * progress) / 100;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={$ui("Scroll back to top")}
      tabIndex={visible ? 0 : -1}
      title={$ui("Back to top")}
      className={`fixed z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full cursor-pointer flex items-center justify-center transition-all duration-300 transform select-none right-5 bottom-20 lg:bottom-8 lg:right-8 group shadow-lg hover:shadow-xl hover:-translate-y-1 active:scale-95 bg-white border-none outline-none focus:outline-none focus:ring-0 ${
        visible
          ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
          : "opacity-0 translate-y-4 scale-90 pointer-events-none"
      }`}
    >
      {/* SVG Progress Ring */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none p-0.5"
        viewBox="0 0 44 44"
      >
        {/* Subtle background track */}
        <circle
          cx="22"
          cy="22"
          r={radius}
          className="text-slate-100 dark:text-foreground"
          strokeWidth="2.5"
          stroke="currentColor"
          fill="transparent"
        />
        {/* Dynamic progress track */}
        <circle
          cx="22"
          cy="22"
          r={radius}
          className="text-primary dark:text-primary transition-all duration-150 ease-out"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
        />
      </svg>

      {/* Up Arrow Icon */}
      <i aria-hidden="true" className="ri-arrow-up-line text-lg sm:text-xl text-foreground group-hover:text-primary dark:group-hover:text-primary transition-all duration-200 group-hover:-translate-y-0.5 relative z-10" />
    </button>
  );
}
