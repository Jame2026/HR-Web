import type { LeaveRequest } from "../types";
import type { LeaveTypePolicyConfig } from "../services/leaveSettingsService";

export function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function resolveCarryExpiryYmd(
  year: number,
  expireType: "specific_month" | "never",
  expireMonths: number
): string | null {
  if (expireType === "never" || expireMonths <= 0) return null;
  const target = new Date(Date.UTC(year, expireMonths, 0));
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, "0");
  const d = String(target.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeAnnualAvailabilityFromRows(params: {
  yearRows: LeaveRequest[];
  entitlement: number;
  carriedIn: number;
  rate: number;
  policyConfig: LeaveTypePolicyConfig;
  currentYear: number;
  asOfDate: string;
}): { remainingCarry: number; available: number } {
  const { yearRows, entitlement, carriedIn, rate, policyConfig, currentYear, asOfDate } = params;
  const expiryDate = resolveCarryExpiryYmd(
    currentYear,
    policyConfig.allow_carry_over ? policyConfig.carry_over_expire_type : "never",
    policyConfig.carry_over_expire_months
  );
  const usedBeforeExpiry = roundOneDecimal(
    yearRows
      .filter((r) => !expiryDate || r.start_date.slice(0, 10) <= expiryDate)
      .reduce((sum, r) => sum + (r.days || 0) * rate, 0)
  );
  const usedAfterExpiry = roundOneDecimal(
    yearRows
      .filter((r) => Boolean(expiryDate) && r.start_date.slice(0, 10) > expiryDate!)
      .reduce((sum, r) => sum + (r.days || 0) * rate, 0)
  );

  if (!expiryDate) {
    const totalUsed = roundOneDecimal(usedBeforeExpiry + usedAfterExpiry);
    return {
      remainingCarry: roundOneDecimal(Math.max(0, carriedIn - totalUsed)),
      available: roundOneDecimal(Math.max(0, entitlement + carriedIn - totalUsed)),
    };
  }

  const unusedCarry = roundOneDecimal(Math.max(0, carriedIn - usedBeforeExpiry));
  const entitlementUsed = roundOneDecimal(Math.max(0, usedBeforeExpiry - carriedIn) + usedAfterExpiry);
  const remainingCarry = asOfDate <= expiryDate ? unusedCarry : 0;
  const available = roundOneDecimal(Math.max(0, remainingCarry + entitlement - entitlementUsed));
  return { remainingCarry, available };
}
