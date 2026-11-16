import type { ReactNode } from "react";
import LanguageSwitcher from "@/components/layout/topbar/LanguageSwitcher";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

interface AuthPageLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  titleId?: string;
  fitViewport?: boolean;
}

export function AuthPageLayout({ title, subtitle, children, titleId = "auth-title", fitViewport = false }: AuthPageLayoutProps) {
  const $ui = useAppUiText();

  return (
    <div className={`relative isolate flex items-center justify-center overflow-hidden bg-[#eef4fb] px-4 sm:px-6 ${fitViewport ? "h-dvh py-4" : "min-h-screen py-16 sm:py-20"}`}>
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f3f7fc_52%,#e8f1f8_100%)]" aria-hidden="true" />
      <div className="absolute -left-40 -top-40 -z-10 h-[360px] w-[360px] rounded-full border-[60px] border-blue-200/20 blur-xl" aria-hidden="true" />
      <div className="absolute -bottom-40 -right-36 -z-10 h-[380px] w-[380px] rounded-full border-[65px] border-cyan-100/30 blur-xl" aria-hidden="true" />

      <div className="absolute right-4 top-4 z-20 sm:right-7 sm:top-6">
        <LanguageSwitcher showLabel />
      </div>

      <main className="relative z-10 w-full max-w-[400px]">
        <section className="w-full rounded-[24px] border border-slate-200/80 bg-white px-6 py-10 shadow-[0_20px_50px_-28px_rgba(30,86,160,0.28)] sm:px-9 sm:py-12" aria-labelledby={titleId}>
          <header className="mb-8 text-center">
            <img src="/logo-mark.png" alt={$ui("HRM-OPS logo")} className="mx-auto mb-3 h-20 w-28 object-contain" />
            <h1 id={titleId} className="text-[28px] font-bold leading-tight tracking-[-0.025em] text-[#152238] sm:text-[32px]">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{subtitle}</p>
            <div className="mx-auto mt-3 h-1 w-12 rounded-full bg-gradient-to-r from-[#2764c9] to-[#1599b5]" aria-hidden="true" />
          </header>

          {children}

          <footer className="mt-8 border-t border-slate-200 pt-5 text-center">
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
  );
}
