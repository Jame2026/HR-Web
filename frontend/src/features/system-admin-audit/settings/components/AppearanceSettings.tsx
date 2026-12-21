import { useEffect, useState } from "react";
import { FontSettings } from "./FontSettings";
import { useTranslation } from "react-i18next";
import { useUiText } from "@/hooks/useUiText";
import { useTheme, type SystemThemeMode } from "@/app/providers/ThemeContext";
import { usePermissions } from "@/features/auth";
import { changeUiLanguage } from "@/i18n";
import { getSystemSettings, saveSystemSettings } from "@/shared/lib/systemSettingsClient";

const SYSTEM_THEME_OPTIONS = [
  { key: "both", icon: "ri-contrast-2-line", label: "Allow Light and Dark", desc: "Users can choose Light or Dark on their browser." },
  { key: "light", icon: "ri-sun-line", label: "Light Only", desc: "Light mode is applied for all users." },
  { key: "dark", icon: "ri-moon-line", label: "Dark Only", desc: "Dark mode is applied for all users." },
] as const;

function isSystemThemeMode(value: unknown): value is SystemThemeMode {
  return value === "both" || value === "light" || value === "dark";
}

export function AppearanceSettings() {
  const tx = useUiText();
  const { isAdmin, isSuperAdmin, can } = usePermissions();
  const canManageSystemTheme = isAdmin || isSuperAdmin || can("settings");
  const { theme, setTheme, systemThemeMode, refreshSystemThemeMode } = useTheme();
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  const [pending, setPending] = useState<string | null>(null);
  const [languageError, setLanguageError] = useState(false);
  const [savedMode, setSavedMode] = useState<SystemThemeMode>(systemThemeMode);
  const [modeLoading, setModeLoading] = useState(canManageSystemTheme);
  const [modeSaving, setModeSaving] = useState<SystemThemeMode | null>(null);
  const [modeError, setModeError] = useState(false);

  useEffect(() => {
    setSavedMode(systemThemeMode);
  }, [systemThemeMode]);

  useEffect(() => {
    if (!canManageSystemTheme) {
      setModeLoading(false);
      return;
    }
    let active = true;
    getSystemSettings(["theme_mode"]).then(({ data, error }) => {
      if (!active) return;
      const value = data?.find((row) => row.key === "theme_mode")?.value;
      if (!error && isSystemThemeMode(value)) setSavedMode(value);
      setModeLoading(false);
    });
    return () => {
      active = false;
    };
  }, [canManageSystemTheme]);

  const selectSystemTheme = async (mode: SystemThemeMode) => {
    if (modeSaving || modeLoading || mode === savedMode) return;
    setModeSaving(mode);
    setModeError(false);
    const { error } = await saveSystemSettings([{ key: "theme_mode", value: mode, type: "string" }]);
    if (error) {
      setModeError(true);
      setModeSaving(null);
      return;
    }
    setSavedMode(mode);
    await refreshSystemThemeMode();
    setModeSaving(null);
  };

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

  const optionClass = (selected: boolean) => `flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${selected ? "border-primary/60 bg-accent text-accent-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`;

  return (
    <div className="w-full space-y-5">
      {canManageSystemTheme && (
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <fieldset disabled={modeLoading || modeSaving !== null} aria-busy={modeLoading || modeSaving !== null}>
            <legend className="text-base font-semibold text-foreground">{tx("System Theme")}</legend>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {SYSTEM_THEME_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => selectSystemTheme(option.key)}
                  aria-pressed={savedMode === option.key}
                  className={optionClass(savedMode === option.key)}
                >
                  <i aria-hidden="true" className={`${option.icon} text-xl`} />
                  {tx(option.label)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {tx(SYSTEM_THEME_OPTIONS.find((option) => option.key === savedMode)?.desc ?? SYSTEM_THEME_OPTIONS[0].desc)}
            </p>
            {modeSaving && <p role="status" className="mt-2 text-sm text-muted-foreground">{tx("Saving...")}</p>}
            {modeError && <p role="alert" className="mt-2 text-sm text-destructive">{tx("Theme preference could not be saved. Please try again.")}</p>}
          </fieldset>
        </section>
      )}

      {savedMode === "both" && (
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
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {tx("This preference is saved on this browser and applies across the system.")}
          </p>
        </section>
      )}

      <FontSettings />

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <fieldset disabled={pending !== null} aria-busy={pending !== null}>
          <legend className="text-base font-semibold text-foreground">{tx("Language")}</legend>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(["en", "km"] as const).map((code) => (
              <button key={code} type="button" onClick={() => selectLanguage(code)} aria-pressed={language === code} className={optionClass(language === code)}>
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
