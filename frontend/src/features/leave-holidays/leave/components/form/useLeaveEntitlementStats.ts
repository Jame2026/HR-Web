import { useMemo } from "react";
import type { LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { getLeaveTypeSlug } from "../../services/leaveSettingsService";

interface EntitlementStatsParams {
  activeEmpId: string;
  formData: LeaveFormData;
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  requestedDays: number;
  isSuperAdmin: boolean;
  activeTypeCfg: { isUnpaid?: boolean; allowNegativeBalance?: boolean; rate?: number };
}

export function useLeaveEntitlementStats({
  activeEmpId,
  formData,
  getLeaveTypeStats,
  requestedDays,
  isSuperAdmin,
  activeTypeCfg,
}: EntitlementStatsParams) {
  const currentStats: LeaveTypeBalanceStats = useMemo(() => {
    if (!activeEmpId || !formData.leave_type) return { balance: 0, used: 0, available: 0, pending: 0 };
    return getLeaveTypeStats(activeEmpId, formData.leave_type);
  }, [activeEmpId, formData.leave_type, getLeaveTypeStats]);

  const slug = getLeaveTypeSlug(formData.leave_type);
  const isNoLimit = Boolean(
    activeTypeCfg.isUnpaid ||
    slug === "unpaid" ||
    currentStats.isUnpaid ||
    currentStats.available === "Unlimited"
  );
  const numAvailable = typeof currentStats.available === "number" ? currentStats.available : 0;
  const deductedDays = Math.round(requestedDays * (activeTypeCfg.rate ?? 1) * 10) / 10;
  const allowNegative = Boolean(activeTypeCfg.allowNegativeBalance);
  const rawAfter = Math.round((numAvailable - deductedDays) * 10) / 10;
  const remainingAfterLeave: number | string = isNoLimit
    ? "Unlimited"
    : allowNegative
      ? rawAfter
      : Math.max(0, rawAfter);
  const hasFiniteLimit = slug === "annual" || Number(currentStats.balance) > 0;
  const isOverBalance =
    !isNoLimit &&
    !allowNegative &&
    hasFiniteLimit &&
    deductedDays > numAvailable &&
    !isSuperAdmin;

  return {
    currentStats,
    remainingAfterLeave,
    isOverBalance,
  };
}
