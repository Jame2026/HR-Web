import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUiText } from "@/hooks/useUiText";
import { useTheme } from "@/app/providers/ThemeContext";
import { changeUiLanguage } from "@/i18n";

export function AppearanceSettings() {
  const tx = useUiText();
  const { theme, setTheme } = useTheme();
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  const [pending, setPending] = useState<string | null>(null);
  const [languageError, setLanguageError] = useState(false);

  const selectLanguage = async (code: "en" | "km") => {
    if (pending || code === language) return;
    setPending(code);
    setLanguageError(false);
    try {
      await changeUiLanguage(code);
    } catch {
      setLanguageError(true);
    } finally {
      setPending(null);
    }
  };

  const optionClass = (selected: boolean) => `flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-wait disabled:opacity-70 cursor-pointer ${selected ? "border-primary/60 bg-accent text-accent-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`;

  return (
    <div className="w-full max-w-3xl space-y-5">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <fieldset>
          <legend className="text-base font-semibold text-foreground">{tx("Display Mode")}</legend>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {([
              { key: "light", label: "Light", icon: "ri-sun-line" },
              { key: "dark", label: "Dark", icon: "ri-moon-line" },
            ] as const).map((option) => (
              <button key={option.key} type="button" onClick={() => setTheme(option.key)} aria-pressed={theme === option.key} className={optionClass(theme === option.key)}>
                <i aria-hidden="true" className={`${option.icon} text-xl`} />
                {tx(option.label)}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tx("This preference is saved on this browser and applies across the system.")}</p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <fieldset disabled={pending !== null} aria-busy={pending !== null}>
          <legend className="text-base font-semibold text-foreground">{tx("Language")}</legend>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(["en", "km"] as const).map((code) => (
              <button key={code} type="button" onClick={() => { void selectLanguage(code); }} aria-pressed={language === code} className={optionClass(language === code)}>
                <i aria-hidden="true" className={`${pending === code ? "ri-loader-4-line animate-spin" : "ri-translate-2"} text-xl`} />
                <span lang={code}>{code === "en" ? "English" : "ខ្មែរ"}</span>
              </button>
            ))}
          </div>
        </fieldset>
        {pending && <p role="status" className="mt-3 text-sm text-muted-foreground">{tx("Loading...")}</p>}
        {languageError && <p role="alert" className="mt-3 text-sm text-destructive">{tx("Language could not be loaded. Please try again.")}</p>}
      </section>
    </div>
  );
}
