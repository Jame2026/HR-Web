import i18n from './index';

/** Translate presentation text; preserve custom values, nodes, IDs, and records. */
export function uiText<T>(value: T, values?: Record<string, unknown>): T {
  if (typeof value !== 'string' || !value) return value;
  const key = value.replace(/\s+/g, ' ').trim();
  return i18n.t(`ui.${key}`, {
    ...values, defaultValue: value, keySeparator: false, nsSeparator: false,
  }) as T;
}
