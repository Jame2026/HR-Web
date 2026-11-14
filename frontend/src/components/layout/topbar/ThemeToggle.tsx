import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/app/providers/ThemeContext';
import { Button } from '@/shared/components/ui/button';
import { FluentIcon } from '@/shared/components/ui/fluent-icon';

export default function ThemeToggle() {
  const $ui = useAppUiText();
  const { isDark, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const label = t(isDark ? 'theme.toLight' : 'theme.toDark');

  return (
    <Button type="button" variant="ghost" size="icon" onClick={toggleTheme}
      aria-label={$ui(label)} aria-pressed={isDark} title={$ui(label)}
      className="size-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground">
      <FluentIcon name="appearance" className="size-6" />
    </Button>
  );
}
