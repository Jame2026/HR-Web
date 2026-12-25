import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { calculateDays } from "../../dateUtils";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { exportLeaveApplicationSlip } from "../../exports/exportLeaveApplicationSlip";
import { matchLeaveEmployee } from "./leaveEmployeeMatch";
import { findLineManager } from "./leaveFormHelpers";
import {
  type LeaveTypeSetting,
  getLeaveTypeSlug,
  getLeaveTypeTheme,
  getStoredLeaveTypes,
  fetchLeaveSettings,
  isAttachmentRequired,
  resolveLeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import { useLeaveFormApproverResolution } from "./useLeaveFormApproverResolution";
import { useLeaveEntitlementStats } from "./useLeaveEntitlementStats";
import { useLeaveAttachmentHandling } from "./useLeaveAttachmentHandling";
import { useAnnualLeavePreview } from "../../hooks/useAnnualLeavePreview";

interface UseCreateLeaveFormStateParams {
  employees: Employee[];
  myEmployee: Employee | null;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  isSuperAdmin: boolean;
  myApproverName: string;
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  leaveTypes?: LeaveTypeSetting[];
  formMode?: "self" | "for_employee" | "direct_create";
}

export function useCreateLeaveFormState({
  employees,
  myEmployee,
  formData,
  setFormData,
  isSuperAdmin,
  myApproverName,
  getLeaveTypeStats,
  leaveTypes: propLeaveTypes,
  formMode = "self",
}: UseCreateLeaveFormStateParams) {
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState(false);
  const [showDeductionPeriod, setShowDeductionPeriod] = useState(false);
  const empDropdownRef = useRef<HTMLDivElement>(null);

  const [allLeaveTypes, setAllLeaveTypes] = useState<LeaveTypeSetting[]>(() => {
    if (propLeaveTypes && propLeaveTypes.length > 0) return propLeaveTypes;
    return getStoredLeaveTypes();
  });

  useEffect(() => {
    if (propLeaveTypes && propLeaveTypes.length > 0) {
      setAllLeaveTypes(propLeaveTypes);
    } else {
      fetchLeaveSettings().then((data) => {
        if (data && data.length > 0) setAllLeaveTypes(data);
      });
    }

    const handleUpdate = (e: any) => {
      const detail = e.detail;
      setAllLeaveTypes(Array.isArray(detail) ? detail : getStoredLeaveTypes());
    };
    window.addEventListener("leave_types_settings_updated", handleUpdate);
    return () => window.removeEventListener("leave_types_settings_updated", handleUpdate);
  }, [propLeaveTypes]);

  const activeLeaveTypes = useMemo(() => {
    const active = allLeaveTypes.filter((t) => t.is_active);
    return active.length > 0 ? active : allLeaveTypes;
  }, [allLeaveTypes]);

  const currentLeaveTypeSetting = useMemo(() => {
    return activeLeaveTypes.find((t) => {
      const slug = getLeaveTypeSlug(t);
      return (
        slug === formData.leave_type ||
        t.code?.toLowerCase() === formData.leave_type?.toLowerCase() ||
        t.id === formData.leave_type
      );
    });
  }, [activeLeaveTypes, formData.leave_type]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(e.target as Node)) {
        setIsEmpDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeEmpId =
    formData.employee_id ||
    (formMode === "self" ? myEmployee?.id : "") ||
    "";

  const selectedEmployee = useMemo(() => {
    if (!activeEmpId) return null;
    return (
      employees.find((e) => e.id === activeEmpId) ||
      (myEmployee?.id === activeEmpId ? myEmployee : null)
    );
  }, [employees, myEmployee, activeEmpId]);

  const lineManager = useMemo(() => {
    return findLineManager(employees, selectedEmployee, activeEmpId, myEmployee, myApproverName);
  }, [selectedEmployee, employees, activeEmpId, myEmployee, myApproverName]);

  // Strict resolution matching employee view detail
  const { supervisorName, headOfDepartmentName } = useLeaveFormApproverResolution({
    selectedEmployee,
    employees,
    myEmployee,
    myApproverName,
    activeEmpId,
  });

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => matchLeaveEmployee(e, employeeSearch));
  }, [employees, employeeSearch]);

  const annualPreview = useAnnualLeavePreview(activeEmpId, formData);
  const requestedDays = annualPreview.days;

  const attachmentDays = annualPreview.loading ? calculateDays(formData.start_date, formData.end_date) : requestedDays;

  const activeTypeCfg = useMemo(() => {
    const fallback = LEAVE_TYPE_CONFIG[formData.leave_type] || LEAVE_TYPE_CONFIG.annual;
    const theme = getLeaveTypeTheme(currentLeaveTypeSetting?.code || formData.leave_type);
    const policyConfig = resolveLeaveTypePolicyConfig(
      currentLeaveTypeSetting || { code: formData.leave_type, name: formData.leave_type }
    );
    return {
      code: currentLeaveTypeSetting?.short_code || currentLeaveTypeSetting?.code || fallback.code,
      label: currentLeaveTypeSetting?.name || fallback.label,
      icon: theme.icon,
      bg: theme.bg,
      text: theme.text,
      border: theme.border,
      badgeBg: theme.badgeBg,
      requiresUpload: currentLeaveTypeSetting
        ? isAttachmentRequired(currentLeaveTypeSetting, attachmentDays)
        : fallback.requiresUpload,
      defaultDays: fallback.defaultDays,
      isUnpaid: currentLeaveTypeSetting?.is_unpaid ?? false,
      periodType: currentLeaveTypeSetting?.period_type || "daily",
      eligibleFor: currentLeaveTypeSetting?.eligible_for || "both",
      excludedContractTypes: currentLeaveTypeSetting?.excluded_contract_types || [],
      rate: currentLeaveTypeSetting?.rate ?? 1.0,
      allowNegativeBalance: policyConfig.allow_negative_balance,
      leaveOptions: policyConfig.leave_options,
    };
  }, [currentLeaveTypeSetting, formData.leave_type, attachmentDays]);

  const stats = useLeaveEntitlementStats({
    activeEmpId,
    formData,
    getLeaveTypeStats,
    requestedDays,
    isSuperAdmin,
    activeTypeCfg,
  });

  const attachments = useLeaveAttachmentHandling({
    formData,
    setFormData,
  });

  const handleExportSlip = useCallback(() => {
    exportLeaveApplicationSlip({
      form: formData,
      employee: selectedEmployee,
      approverName: supervisorName || "Direct Line Manager / HR",
      stats: stats.currentStats,
      requestedDays,
    });
  }, [formData, selectedEmployee, supervisorName, stats.currentStats, requestedDays]);

  return {
    activeEmpId,
    employeeSearch,
    setEmployeeSearch,
    isEmpDropdownOpen,
    setIsEmpDropdownOpen,
    showDeductionPeriod,
    setShowDeductionPeriod,
    empDropdownRef,
    selectedEmployee,
    lineManager,
    supervisorName,
    headOfDepartmentName,
    filteredEmployees,
    requestedDays,
    annualPreview,
    activeLeaveTypes,
    currentLeaveTypeSetting,
    activeTypeCfg,
    handleExportSlip,
    ...stats,
    ...attachments,
  };
}
