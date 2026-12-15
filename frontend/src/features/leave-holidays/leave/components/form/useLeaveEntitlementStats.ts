import { useMemo } from "react";
import type { LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import {
  SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES,
  MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES,
} from "../../constants";
import { getLeaveTypeSlug } from "../../services/leaveSettingsService";

interface EntitlementStatsParams {
  activeEmpId: string;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  requestedDays: number;
  isSuperAdmin: boolean;
  activeTypeCfg: { isUnpaid?: boolean; allowNegativeBalance?: boolean; rate?: number };
}

export function useLeaveEntitlementStats({
  activeEmpId,
  formData,
  setFormData,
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

  const handleSelectSpecialCategory = (catId: string) => {
    const cat = SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    setFormData((prev) => {
      let nextEnd = prev.end_date;
      if (prev.start_date && cat.defaultDays > 0) {
        const d = new Date(prev.start_date);
        d.setDate(d.getDate() + (cat.defaultDays - 1));
        nextEnd = d.toISOString().split("T")[0];
      }
      return {
        ...prev,
        category_law: cat.name,
        end_date: nextEnd,
      };
    });
  };

  const handleSelectMaternityCategory = (catId: string) => {
    const cat = MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    setFormData((prev) => {
      let nextEnd = prev.end_date;
      if (prev.start_date && cat.defaultDays > 0) {
        const d = new Date(prev.start_date);
        d.setDate(d.getDate() + (cat.defaultDays - 1));
        nextEnd = d.toISOString().split("T")[0];
      }
      return {
        ...prev,
        category_law: `${cat.name} (${cat.lawRef})`,
        end_date: nextEnd,
      };
    });
  };

  const handleApply90DaysMaternity = () => {
    setFormData((prev) => {
      if (!prev.start_date) return prev;
      const start = new Date(prev.start_date);
      const end = new Date(start);
      end.setDate(end.getDate() + 89);
      return {
        ...prev,
        end_date: end.toISOString().split("T")[0],
      };
    });
  };

  return {
    currentStats,
    remainingAfterLeave,
    isOverBalance,
    handleSelectSpecialCategory,
    handleSelectMaternityCategory,
    handleApply90DaysMaternity,
  };
}
