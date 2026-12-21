import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ThemeContext, type ThemeMode, type SystemThemeMode, type ThemeContextValue } from "./ThemeContext";
import { isFontPreference, resolveFontFamily } from "./systemFont";
import { api } from "@/shared/lib/apiClient";

const STORAGE_KEY = "hrsystem-theme";
const SYSTEM_STORAGE_KEY = "hrsystem-theme-mode";
const FONT_STORAGE_KEY = "hrsystem-font";
const POLICY_REFRESH_MS = 60_000;
const THEME_COLOR: Record<ThemeMode, string> = { light: "#ffffff", dark: "#1a1c24" };

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

function isSystemThemeMode(value: unknown): value is SystemThemeMode {
  return value === "both" || isThemeMode(value);
}

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
  }
}

function getInitialPreference(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const saved = readStored(STORAGE_KEY);
  return isThemeMode(saved) ? saved : "light";
}

function getInitialSystemMode(): SystemThemeMode {
  if (typeof window === "undefined") return "both";
  const saved = readStored(SYSTEM_STORAGE_KEY);
  return isSystemThemeMode(saved) ? saved : "both";
}

export function ThemeProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [systemFont, setSystemFont] = useState<string>(() => {
    const cached = readStored(FONT_STORAGE_KEY);
    return isFontPreference(cached) ? cached : "aptos";
  });
  const applySystemFont = useCallback((font: string) => {
    if (!isFontPreference(font)) return;
    setSystemFont(font);
    writeStored(FONT_STORAGE_KEY, font);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--system-font", resolveFontFamily(systemFont));
  }, [systemFont]);

  const [preference, setPreference] = useState<ThemeMode>(getInitialPreference);
  const [systemThemeMode, setSystemThemeMode] = useState<SystemThemeMode>(getInitialSystemMode);
  const theme: ThemeMode = systemThemeMode === "both" ? preference : systemThemeMode;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
    document
      .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute("content", THEME_COLOR[theme]);
  }, [theme]);

  useEffect(() => {
    writeStored(STORAGE_KEY, preference);
  }, [preference]);

  useEffect(() => {
    writeStored(SYSTEM_STORAGE_KEY, systemThemeMode);
  }, [systemThemeMode]);

  const refreshSystemThemeMode = useCallback(async () => {
    try {
      const info = await api.get<{ themeMode?: unknown }>("/public/info", {
        signal: AbortSignal.timeout(10000),
      });
      if (isSystemThemeMode(info?.themeMode)) setSystemThemeMode(info.themeMode);
    } catch {
    }
  }, []);

  useEffect(() => {
    void refreshSystemThemeMode();
    const handleVisible = () => {
      if (document.visibilityState === "visible") void refreshSystemThemeMode();
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === FONT_STORAGE_KEY && isFontPreference(event.newValue)) {
        setSystemFont(event.newValue);
      }
      if (event.key === STORAGE_KEY && isThemeMode(event.newValue)) setPreference(event.newValue);
      if (event.key === SYSTEM_STORAGE_KEY && isSystemThemeMode(event.newValue)) setSystemThemeMode(event.newValue);
    };
    window.addEventListener("focus", handleVisible);
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("storage", handleStorage);
    const intervalId = setInterval(handleVisible, POLICY_REFRESH_MS);
    return () => {
      window.removeEventListener("focus", handleVisible);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("storage", handleStorage);
      clearInterval(intervalId);
    };
  }, [refreshSystemThemeMode]);

  const setTheme = useCallback((next: ThemeMode) => setPreference(next), []);
  const toggleTheme = useCallback(
    () => setPreference((current) => (current === "dark" ? "light" : "dark")),
    []
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      systemFont,
      setSystemFont: applySystemFont,
      theme,
      preference,
      systemThemeMode,
      isDark: theme === "dark",
      setTheme,
      toggleTheme,
      refreshSystemThemeMode,
    }),
    [theme, preference, systemThemeMode, systemFont, applySystemFont, setTheme, toggleTheme, refreshSystemThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
