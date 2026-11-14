import i18n from './index';

export function getUiLocale(englishLocale = 'en-US'): string {
  return i18n.resolvedLanguage?.startsWith('km') ? 'km-KH' : englishLocale;
}
