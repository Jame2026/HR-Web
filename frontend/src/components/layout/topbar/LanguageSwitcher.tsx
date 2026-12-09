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

export default function LanguageSwitcher({ showLabel = false, codeLabel = false }: { showLabel?: boolean; codeLabel?: boolean }) {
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
        <Button type="button" variant="ghost" size={showLabel || codeLabel ? "default" : "icon"} aria-label={$ui(label)} title={$ui(label)} aria-busy={pending} disabled={pending}
          className={showLabel
            ? "h-12 shrink-0 gap-3 rounded-full border border-border bg-card/90 px-5 text-sm font-medium text-foreground shadow-sm backdrop-blur hover:bg-card"
            : codeLabel
              ? "h-10 shrink-0 gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              : "size-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"}>
          {(showLabel || codeLabel)
            ? <LanguageFlagIcon code={language} className={showLabel ? "h-4.5 w-7" : undefined} />
            : <FluentIcon name="language" className="size-6" />}
          {showLabel && <span>{currentName}</span>}
          {codeLabel && <span>{currentCode}</span>}
          {(showLabel || codeLabel) && <i className="ri-arrow-down-s-line text-lg" aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-48 rounded-lg p-1.5">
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
