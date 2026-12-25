import type { CarryOverExpireType } from './leave-type-policy-config.js';
import { roundDays } from '../services/annual-leave-carry-forward.js';

export interface AvailableBalanceInput {
  entitlement: number;
  carriedIn: number;
  usedBeforeExpiry: number;
  usedAfterExpiry: number;
  startDate: string;
  year: number;
  expireType: CarryOverExpireType;
  expireMonths: number;
}

export interface AvailableBalanceResult {
  entitlement: number;
  carriedIn: number;
  remainingCarry: number;
  expiredCarry: number;
  entitlementUsed: number;
  available: number;
  carryExpiryDate: string | null;
}

export function resolveCarryExpiryDate(
  year: number,
  expireType: CarryOverExpireType,
  expireMonths: number,
): string | null {
  if (expireType === 'never' || expireMonths <= 0) return null;
  const target = new Date(Date.UTC(year, expireMonths, 0));
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes available leave balance with carry-over expiration tracked separately
 * so expired carried days never deduct from the new year's fresh entitlement.
 */
export function computeAvailableBalance(input: AvailableBalanceInput): AvailableBalanceResult {
  const entitlement = roundDays(Math.max(0, input.entitlement));
  const carriedIn = roundDays(Math.max(0, input.carriedIn));
  const usedBefore = roundDays(Math.max(0, input.usedBeforeExpiry));
  const usedAfter = roundDays(Math.max(0, input.usedAfterExpiry));
  const carryExpiryDate = resolveCarryExpiryDate(input.year, input.expireType, input.expireMonths);

  if (!carryExpiryDate) {
    const totalUsed = roundDays(usedBefore + usedAfter);
    const carryRemaining = roundDays(Math.max(0, carriedIn - totalUsed));
    const entitlementUsed = roundDays(Math.max(0, totalUsed - carriedIn));
    return {
      entitlement,
      carriedIn,
      remainingCarry: carryRemaining,
      expiredCarry: 0,
      entitlementUsed,
      available: roundDays(carryRemaining + entitlement - entitlementUsed),
      carryExpiryDate: null,
    };
  }

  const unusedCarryBeforeExpiry = roundDays(Math.max(0, carriedIn - usedBefore));
  const entitlementUsedBefore = roundDays(Math.max(0, usedBefore - carriedIn));
  const entitlementUsed = roundDays(entitlementUsedBefore + usedAfter);
  const requestBeforeExpiry = input.startDate.slice(0, 10) <= carryExpiryDate;
  const remainingCarry = requestBeforeExpiry ? unusedCarryBeforeExpiry : 0;
  const expiredCarry = requestBeforeExpiry ? 0 : unusedCarryBeforeExpiry;

  return {
    entitlement,
    carriedIn,
    remainingCarry,
    expiredCarry,
    entitlementUsed,
    available: roundDays(remainingCarry + entitlement - entitlementUsed),
    carryExpiryDate,
  };
}

export function slugFromCodeOrName(value: string): string | null {
  const key = value.trim().toLowerCase();
  if (key === 'al' || key === 'annual' || key.includes('annual leave')) return 'annual';
  if (key === 'sl' || key === 'sick' || key.includes('sick leave')) return 'sick';
  if (key === 'ul' || key === 'up' || key === 'unpaid' || key.includes('unpaid leave')) return 'unpaid';
  if (key === 'ml' || key === 'maternity' || key.includes('maternity leave')) return 'maternity';
  if (key === 'pl' || key === 'paternity' || key.includes('paternity leave')) return 'paternity';
  if (key === 'bl' || key === 'bereavement' || key.includes('bereavement leave')) return 'bereavement';
  if (key === 'stl' || key === 'study' || key.includes('study leave')) return 'study';
  if (key === 'sp' || key === 'special' || key.includes('special leave')) return 'special';
  if (key === 'cl' || key === 'compensatory' || key.includes('compensatory')) return 'compensatory';
  return null;
}

export function matchesLeaveType(requestType: string, type: { code: string; name: string }, slug: string | null): boolean {
  const normalized = requestType.trim().toLowerCase();
  if (normalized === type.code.trim().toLowerCase() || normalized === type.name.trim().toLowerCase()) return true;
  const requestSlug = slugFromCodeOrName(normalized);
  if (slug && requestSlug) return requestSlug === slug;
  return normalized.split(/[^a-z0-9]+/).includes(type.code.trim().toLowerCase());
}
