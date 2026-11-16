import { useState } from "react";
import { toast } from "@/components/Toast";
import { changeUiLanguage } from "@/i18n";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { FluentIcon } from '@/shared/components/ui/fluent-icon';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from '@/shared/components/ui/dropdown-menu';

export default function LanguageSwitcher({ showLabel = false }: { showLabel?: boolean }) {
  const $ui = useAppUiText();
  const [pending, setPending] = useState(false);
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.split('-')[0] ?? 'en';
  const currentName = language === 'km' ? 'ខ្មែរ' : 'English';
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
        <Button type="button" variant="ghost" size={showLabel ? "default" : "icon"} aria-label={$ui(label)} title={$ui(label)} aria-busy={pending} disabled={pending}
          className={showLabel
            ? "h-12 shrink-0 gap-3 rounded-full border border-slate-200 bg-white/90 px-5 text-sm font-medium text-slate-700 shadow-sm backdrop-blur hover:bg-white hover:text-slate-900"
            : "size-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"}>
          <FluentIcon name="language" className={showLabel ? "size-5" : "size-6"} />
          {showLabel && <span>{currentName}</span>}
          {showLabel && <i className="ri-arrow-down-s-line text-lg" aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-48 rounded-lg p-1.5">
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={language} onValueChange={code => { void selectLanguage(code as 'en' | 'km'); }}>
          <DropdownMenuRadioItem value="en"><span lang="en">English</span></DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="km"><span lang="km" className="font-khmer">ខ្មែរ</span></DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
