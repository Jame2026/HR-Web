export const AUTO_CHECKOUT_START_MINUTE = 17 * 60;
export const AUTO_CHECKOUT_RADIUS_M = 100;
export const AUTO_CHECKOUT_ALERT_DISTANCES_KEY = 'auto_checkout_alert_distances';
export interface AlertDistances { first_m: number; second_m: number }
export interface CheckoutDistances extends AlertDistances { radius_m: number }
export function isCheckoutAlertSetting(key: string) {
  return key === AUTO_CHECKOUT_ALERT_DISTANCES_KEY || /^(bu|site)_auto_checkout_alert_distances_[A-Za-z0-9-]+$/.test(key);
}
export function parseAlertDistances(value: unknown): AlertDistances | null {
  if (typeof value !== 'string') return null;
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
      || Object.keys(parsed).some((key) => key !== 'first_m' && key !== 'second_m')) return null;
    const { first_m, second_m } = parsed;
    return typeof first_m === 'number' && typeof second_m === 'number' && Number.isFinite(first_m) && Number.isFinite(second_m)
      && first_m > 0 && first_m < second_m && second_m <= 100_000 ? { first_m, second_m } : null;
  } catch { return null; }
}
export function resolveCheckoutDistances(radius: number | null | undefined, value?: string | null): CheckoutDistances | null {
  const radius_m = radius ?? AUTO_CHECKOUT_RADIUS_M;
  if (!Number.isFinite(radius_m) || radius_m <= 0) return null;
  const alerts = value == null ? { first_m: radius_m * 0.5, second_m: radius_m * 0.8 } : parseAlertDistances(value);
  if (!alerts || alerts.second_m >= radius_m) return null;
  return { ...alerts, radius_m };
}
export interface PositionInput { latitude: number; longitude: number; accuracy: number; timestamp: number }
export interface CheckoutState { recordId?: string; policyKey?: string; notifiedFirst?: boolean; notifiedSecond?: boolean }
export type CheckoutBand = 'inside' | 'first-alert' | 'second-alert' | 'outside';

/** An uncertain boundary fix can warn, but can never automatically close attendance. */
export function checkoutBand(input: PositionInput, site: { latitude: number | null; longitude: number | null } | null, now: Date,
  distances: CheckoutDistances = { first_m: 50, second_m: 80, radius_m: 100 }): CheckoutBand | null {
  if (!site || site.latitude == null || site.longitude == null || !Number.isFinite(input.timestamp)
    || now.getTime() - input.timestamp > 60_000 || input.timestamp > now.getTime() + 5000
    || !Number.isFinite(input.latitude) || Math.abs(input.latitude) > 90 || !Number.isFinite(input.longitude) || Math.abs(input.longitude) > 180
    || !Number.isFinite(input.accuracy) || input.accuracy < 0 || input.accuracy > distances.radius_m) return null;
  const rad = (n: number) => n * Math.PI / 180;
  const a = Math.sin(rad(input.latitude - site.latitude) / 2) ** 2
    + Math.cos(rad(input.latitude)) * Math.cos(rad(site.latitude)) * Math.sin(rad(input.longitude - site.longitude) / 2) ** 2;
  const distance = 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // A centimetre of numerical tolerance keeps an exact boundary fix inside.
  if (distance - input.accuracy > distances.radius_m + 0.01) return 'outside';
  if (distance + 0.000001 >= distances.second_m) return 'second-alert';
  if (distance + 0.000001 >= distances.first_m) return 'first-alert';
  return 'inside';
}

export function advanceCheckout(previous: CheckoutState, band: CheckoutBand) {
  const state = { ...previous };
  if (band === 'inside') {
    state.notifiedFirst = false; state.notifiedSecond = false;
    return { state, action: 'none' as const };
  }
  if (band === 'outside') return { state, action: 'auto-out' as const };
  if (band === 'second-alert' && !state.notifiedSecond) {
    state.notifiedFirst = true; state.notifiedSecond = true;
    return { state, action: 'notify-second' as const };
  }
  if (band === 'first-alert' && !state.notifiedFirst) {
    state.notifiedFirst = true;
    return { state, action: 'notify-first' as const };
  }
  return { state, action: 'none' as const };
}
