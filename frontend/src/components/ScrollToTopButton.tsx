import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useCallback } from "react";

export default function ScrollToTopButton() {
  const $ui = useAppUiText();
  const [visible, setVisible] = useState(false);

  const handleScroll = useCallback(() => {
    const scrollTop =
      window.scrollY ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0;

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

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={$ui("Scroll back to top")}
      tabIndex={visible ? 0 : -1}
      title={$ui("Back to top")}
      className={`fixed z-40 size-12 cursor-pointer flex items-center justify-center rounded-full border border-slate-400 bg-slate-50 text-slate-500 shadow-sm transition-all duration-200 select-none right-4 bottom-20 sm:right-5 lg:bottom-8 lg:right-8 group hover:-translate-y-0.5 hover:border-slate-500 hover:bg-white hover:text-slate-700 hover:shadow-md active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        visible
          ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
          : "opacity-0 translate-y-4 scale-90 pointer-events-none"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className="size-6 transition-transform duration-200 group-hover:-translate-y-0.5"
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
