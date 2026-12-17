import { useState, useCallback, useRef, useEffect } from "react";
import { createInitialLeaveForm } from "@/features/leave-holidays";
import type { Employee, LeaveFormData } from "@/features/leave-holidays";
import { useSelfServiceLeaveData } from "./leave/useSelfServiceLeaveData";
import { useSelfServiceLeaveBalances } from "./leave/useSelfServiceLeaveBalances";
import { usePersistedCarryForward } from "@/features/leave-holidays/leave/hooks/usePersistedCarryForward";
import { useSelfServiceLeaveMutations } from "./leave/useSelfServiceLeaveMutations";

interface UseSelfServiceLeaveProps {
  employeeId: string;
  initialEmployee?: Employee | null;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
}

export function useSelfServiceLeave({
  employeeId,
  initialEmployee,
  isSuperAdmin = false,
  isBranchAdmin = false,
}: UseSelfServiceLeaveProps) {
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const [formData, setFormData] = useState<LeaveFormData>(() => ({
    ...createInitialLeaveForm(),
    employee_id: employeeId,
  }));

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((type: "success" | "error" | "info", message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => setToast(null), type === "error" ? 5000 : 3500);
  }, []);

  // 1. Data Hook
  const data = useSelfServiceLeaveData({
    employeeId,
    initialEmployee,
    onStatusToast: (type, message) => showToast(type, message),
  });

  // 2. Balances Hook. Carried days are read from the rollover record so Self Service and
  // the Leave module report identical annual leave numbers.
  const carryForward = usePersistedCarryForward(
    new Date().getFullYear(),
    [employeeId, ...data.allEmployees.map((employee) => employee.id)]
  );
  const balances = useSelfServiceLeaveBalances({
    requests: data.requests,
    allEmployees: data.allEmployees,
    currentEmployee: data.currentEmployee,
    leaveTypePolicies: data.leaveTypePolicies,
    getCarriedForward: carryForward.getCarried,
  });

  // 3. Mutations Hook
  const mutations = useSelfServiceLeaveMutations({
    employeeId,
    formData,
    setFormData,
    getLeaveTypeStats: balances.getLeaveTypeStats,
    requests: data.requests,
    currentEmployee: data.currentEmployee,
    fetchLeave: data.fetchLeave,
    showToast,
    isSuperAdmin,
    isBranchAdmin,
  });

  return {
    requests: data.requests,
    loading: data.loading,
    currentEmployee: data.currentEmployee,
    allEmployees: data.allEmployees,
    myApproverName: data.myApproverName,
    hrApprovers: data.hrApprovers,
    toast,
    formData,
    setFormData,
    getLeaveTypeStats: balances.getLeaveTypeStats,
    getLeaveBalance: balances.getLeaveBalance,
    stats: balances.stats,
    submitting: mutations.submitting,
    cancellingId: mutations.cancellingId,
    handleSubmit: mutations.handleSubmit,
    handleCancelRequest: mutations.handleCancelRequest,
  };
}
