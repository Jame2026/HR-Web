import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import LanguageSwitcher from "@/components/layout/topbar/LanguageSwitcher";
import ThemeToggle from "@/components/layout/topbar/ThemeToggle";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

interface AuthPageLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  titleId?: string;
}

export function AuthPageLayout({ title, subtitle, children, titleId = "auth-title" }: AuthPageLayoutProps) {
  const $ui = useAppUiText();
  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const card = cardRef.current;
    if (!viewport || !card) return;

    const fitCard = () => {
      const availableHeight = viewport.clientHeight;
      const cardHeight = card.offsetHeight;
      setScale(availableHeight > 0 && cardHeight > 0 ? Math.min(1, availableHeight / cardHeight) : 1);
    };
    const observer = new ResizeObserver(fitCard);
    observer.observe(viewport);
    observer.observe(card);
    window.addEventListener("resize", fitCard);
    window.visualViewport?.addEventListener("resize", fitCard);
    fitCard();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitCard);
      window.visualViewport?.removeEventListener("resize", fitCard);
    };
  }, []);

  return (
    <div data-auth-viewport className="relative isolate flex h-dvh flex-col overflow-hidden bg-[#eef4fb] px-3 py-3 dark:bg-background sm:px-6 sm:py-4">
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f3f7fc_52%,#e8f1f8_100%)] dark:bg-none" aria-hidden="true" />
      <div className="absolute -left-40 -top-40 -z-10 h-[360px] w-[360px] rounded-full border-[60px] border-blue-200/20 blur-xl dark:border-blue-500/10" aria-hidden="true" />
      <div className="absolute -bottom-40 -right-36 -z-10 h-[380px] w-[380px] rounded-full border-[65px] border-cyan-100/30 blur-xl dark:border-cyan-400/10" aria-hidden="true" />

      <div className="relative z-20 ml-auto flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher flagOnly />
      </div>

      <div ref={viewportRef} className="relative z-10 flex min-h-0 flex-1 items-center justify-center">
        {/* bg-transparent stops the global dark `main` background from painting square corners behind the card. */}
        <main className="w-full max-w-[400px] shrink-0 bg-transparent" style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}>
          <section ref={cardRef} data-auth-card className="w-full rounded-[24px] border border-slate-200/80 bg-white px-5 py-5 shadow-[0_20px_50px_-28px_rgba(30,86,160,0.28)] dark:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6)] sm:px-8 sm:py-6 [@media(max-height:700px)]:py-4" aria-labelledby={titleId}>
            <header className="mb-5 text-center [@media(max-height:700px)]:mb-4">
              <div className="mb-3 flex items-center justify-center gap-2.5 [@media(max-height:700px)]:mb-2">
                <img src="/logo-mark.png" alt="" className="size-12 object-contain [@media(max-height:700px)]:size-10" />
                <span className="text-2xl font-bold tracking-tight text-[#111827] dark:text-foreground">Samaki</span>
              </div>
              <h1 id={titleId} className="text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#152238] dark:text-foreground sm:text-[30px] [@media(max-height:700px)]:text-2xl">{title}</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{subtitle}</p>
              <div className="mx-auto mt-2 h-1 w-12 rounded-full bg-gradient-to-r from-[#2764c9] to-[#1599b5]" aria-hidden="true" />
            </header>

            {children}

            <footer className="mt-5 border-t border-slate-200 pt-3.5 text-center [@media(max-height:700px)]:mt-4">
              <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
                <i className="ri-shield-check-line text-xl text-[#1599b5]" aria-hidden="true" />
                <span>{$ui("Secure employee access")}</span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                {$ui("© {{year}} OPS Solutions. All rights reserved.", { year: new Date().getFullYear() })}
              </p>
            </footer>
          </section>
        </main>
      </div>
    </div>
  );
}
