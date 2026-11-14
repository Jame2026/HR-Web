import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useState } from "react";

export const ViewMissionScrollTop: React.FC = () => {
  const $ui = useAppUiText();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 150);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      className="fixed bottom-6 right-6 w-9 h-9 rounded-full border border-input bg-white text-muted-foreground hover:text-foreground dark:hover:text-slate-200 shadow-md flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95 z-40"
      title={$ui("Scroll to top")}
      aria-label={$ui("Scroll to top")}
    >
      <i className="ri-arrow-up-line text-base" />
    </button>
  );
};

