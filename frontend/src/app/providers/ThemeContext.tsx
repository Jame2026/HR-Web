import { createContext, useContext } from "react";
import type { SystemFont } from "./systemFont";

export type ThemeMode = "light" | "dark";
export type SystemThemeMode = "both" | ThemeMode;

export interface ThemeContextValue {
  systemFont: SystemFont;
  setSystemFont: (font: SystemFont) => void;
  theme: ThemeMode;
  preference: ThemeMode;
  systemThemeMode: SystemThemeMode;
  isDark: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  refreshSystemThemeMode: () => Promise<void>;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
