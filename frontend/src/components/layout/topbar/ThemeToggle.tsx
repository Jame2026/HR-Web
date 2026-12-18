import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/app/providers/ThemeContext';
import { AppIcon } from '@/shared/components/ui/app-icon';

export default function ThemeToggle() {
  const $ui = useAppUiText();
  const { isDark, toggleTheme, systemThemeMode } = useTheme();
  const { t } = useTranslation();
  const label = t(isDark ? 'theme.toLight' : 'theme.toDark');

  if (systemThemeMode !== "both") return null;

  return (
    <button type="button" onClick={toggleTheme}
      aria-label={$ui(label)} aria-pressed={isDark} title={$ui(label)}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer">
      <AppIcon aria-hidden="true" className={`${isDark ? 'ri-sun-line' : 'ri-moon-line'} text-[22px]`} />
    </button>
  );
}
