import { useState } from "react";
import { GlobeAltIcon } from "@heroicons/react/24/outline";
import { toast } from "@/components/Toast";
import { changeUiLanguage } from "@/i18n";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';

/** Icon-only button: each click switches between English and Khmer. */
export default function LanguageSwitcher() {
  const $ui = useAppUiText();
  const [pending, setPending] = useState(false);
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage?.split('-')[0] ?? 'en') as 'en' | 'km';
  const currentName = language === 'km' ? 'ខ្មែរ' : 'English';
  const label = `${t('common.language')}: ${currentName}`;
  const switchLanguage = async () => {
    setPending(true);
    try { await changeUiLanguage(language === 'km' ? 'en' : 'km'); }
    catch { toast.error('Language could not be loaded. Please try again.'); }
    finally { setPending(false); }
  };

  return (
    <Button type="button" variant="ghost" size="icon" aria-label={$ui(label)} title={$ui(label)} aria-busy={pending} disabled={pending}
      onClick={() => { void switchLanguage(); }}
      className="size-8 shrink-0 p-0 border-0 bg-transparent text-foreground shadow-none hover:bg-transparent hover:text-primary">
      <GlobeAltIcon className="size-6" aria-hidden="true" />
    </Button>
  );
}
