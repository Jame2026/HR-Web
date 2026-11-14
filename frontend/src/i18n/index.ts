import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { loadMessages } from './local/index';
import type { BackendModule } from 'i18next';

const localBackend: BackendModule = {
  type: 'backend',
  init() { /* Local bundles need no service configuration. */ },
  read(language, _namespace, callback) {
    loadMessages(language).then(messages => callback(null, messages)).catch(error => callback(error, false));
  },
};

i18n
  .use(localBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    supportedLngs: ['en', 'km'],
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    fallbackLng: 'en',
    debug: false,
    interpolation: {
      escapeValue: false,
    },
  });

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});
document.documentElement.lang = i18n.language || 'en';

let languageRequest = 0;

/** Preload before switching so open forms retain their state during language changes. */
export async function changeUiLanguage(language: 'en' | 'km') {
  const request = ++languageRequest;
  await i18n.loadLanguages(language);
  if (request !== languageRequest) return;
  if (!i18n.hasResourceBundle(language, 'translation')) throw new Error('Language resources failed to load');
  await i18n.changeLanguage(language);
}

export default i18n;
