import { useState } from "react";
import { toast } from "@/components/Toast";
import { changeUiLanguage } from "@/i18n";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { FluentIcon } from '@/shared/components/ui/fluent-icon';
import LanguageFlagIcon from './LanguageFlagIcon';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from '@/shared/components/ui/dropdown-menu';

export default function LanguageSwitcher({ codeLabel = false, flagOnly = false }: { codeLabel?: boolean; flagOnly?: boolean }) {
  const $ui = useAppUiText();
  const [pending, setPending] = useState(false);
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage?.split('-')[0] ?? 'en') as 'en' | 'km';
  const currentName = language === 'km' ? 'ខ្មែរ' : 'English';
  const currentCode = language.toUpperCase();
  const label = `${t('common.language')}: ${currentName}`;
  const selectLanguage = async (code: 'en' | 'km') => {
    setPending(true);
    try { await changeUiLanguage(code); }
    catch { toast.error('Language could not be loaded. Please try again.'); }
    finally { setPending(false); }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size={codeLabel ? "default" : "icon"} aria-label={$ui(label)} title={$ui(label)} aria-busy={pending} disabled={pending}
          className={codeLabel
            ? "h-10 shrink-0 gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            : flagOnly
              // Sized to match the ThemeToggle beside it so the two read as one control pair.
              ? "size-11 shrink-0 rounded-full border border-border/80 bg-card text-foreground hover:bg-muted"
              : "size-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"}>
          {codeLabel || flagOnly
            ? <LanguageFlagIcon code={language} />
            : <FluentIcon name="language" className="size-6" />}
          {codeLabel && <span>{currentCode}</span>}
          {codeLabel && <i className="ri-arrow-down-s-line text-lg" aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      {/* Above full-screen form panels (z-[60]) so the menu stays visible. */}
      <DropdownMenuContent align="end" sideOffset={8} className="z-[70] w-48 rounded-lg p-1.5">
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={language} onValueChange={code => { void selectLanguage(code as 'en' | 'km'); }}>
          <DropdownMenuRadioItem value="en" className="gap-2">
            <LanguageFlagIcon code="en" />
            <span lang="en">English</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="km" className="gap-2">
            <LanguageFlagIcon code="km" />
            <span lang="km" className="font-khmer">ខ្មែរ</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
