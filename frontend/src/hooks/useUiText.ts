import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Subscribe to language changes while preserving non-text values and custom labels. */
export function useUiText() {
  const { t } = useTranslation();
  return useCallback(<T>(value: T, values?: Record<string, unknown>): T => {
    if (typeof value !== 'string' || !value) return value;
    const key = value.replace(/\s+/g, ' ').trim();
    return t(`ui.${key}`, { ...values, defaultValue: value, keySeparator: false, nsSeparator: false }) as T;
  }, [t]);
}
