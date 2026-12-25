import { todayYMD } from "@/lib/date";
import type { Employee } from "../types";
import type { LeaveTypePolicyConfig } from "../services/leaveSettingsService";
import type { LeaveEntitlementBand } from "../services/leaveEntitlementRuleService";
import {
  AL_DAYS_PER_MONTH,
  calculateSeniorityDays,
  earnedAnnualLeaveInYear,
  isContractEligibleForAnnualLeave,
  roundDays,
} from "./annualLeaveAccrual";

function bandDaysPerMonth(band: LeaveEntitlementBand): number {
  return band.monthly_days > 0 ? band.monthly_days : band.annual_days / 12;
}

export function employeeAnnualLeave(
  employee: Employee | null | undefined,
  year: number,
  cfg: LeaveTypePolicyConfig,
  band?: LeaveEntitlementBand | null
): number {
  if (!employee) return 0;
  if (
    employee.contract_type &&
    !isContractEligibleForAnnualLeave(
      employee.contract_type,
      cfg.excluded_entitlement_contract_types,
      cfg.eligible_entitlement_contract_types
    )
  ) {
    return 0;
  }

  const joinDate = employee.join_date || employee.start_date;
  const yearEnd = `${year}-12-31`;
  const today = todayYMD();
  const asOf = cfg.balance_type === "monthly" && today < yearEnd ? today : yearEnd;
  const earned = earnedAnnualLeaveInYear({
    year,
    joinDate,
    asOf,
    exitDate: employee.last_working_day,
    daysPerMonth: band ? bandDaysPerMonth(band) : AL_DAYS_PER_MONTH,
  });
  return roundDays(earned.days + calculateSeniorityDays(joinDate, asOf, cfg));
}
