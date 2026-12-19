import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo, useCallback } from "react";
import { toast } from "@/components/Toast";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import type { Employee } from "../types";
import type { NewOvertimeForm, OvertimeStatus } from "../types/overtimeTypes";
import { calcOvertimeHours, createOvertimeRecord } from "../services/overtimeService";
import { matchLeaveEmployee } from "@/features/leave-holidays/leave/components/form/leaveEmployeeMatch";
import { todayYMD } from "@/lib/date";

export function useCanSubmitOvertime() {
  const { role, isAdmin, can } = usePermissions();
  const { isSuperAdmin, isBranchAdmin } = useBranchScope();
  const { employee: currentEmp } = useMyEmployee();

  const rName = (role?.name || "").trim().toLowerCase();
  const empTitle = (currentEmp?.role || "").trim().toLowerCase();
  const isManager =
    rName !== "employee" &&
    rName !== "staff" &&
    empTitle !== "employee" &&
    empTitle !== "staff" &&
    (/manager|lead|director|chief|president|head\b/i.test(rName) ||
      /manager|lead|director|supervisor|head\b/i.test(empTitle));

  return isSuperAdmin ||
    isAdmin ||
    isBranchAdmin ||
    role?.is_admin ||
    role?.allowed_modules?.includes("*") ||
    role?.allowed_modules?.includes("overtime") ||
    can("overtime") ||
    isManager;
}

interface UseCreateOvertimeProps {
  initialType: string;
  formMode?: "direct" | "request" | "request_for";
  employees: Employee[];
  initialDate?: string;
  initialEmployeeId?: string;
  isEmployeeFixed?: boolean;
  onSaved?: () => Promise<void> | void;
  onBack: () => void;
  activeBranchId?: string | null;
}

export function useCreateOvertime({
  initialType,
  formMode = "direct",
  employees,
  initialDate,
  initialEmployeeId,
  onSaved,
  onBack,
  activeBranchId,
}: UseCreateOvertimeProps) {
  const canSubmit = useCanSubmitOvertime();
  const today = initialDate ?? todayYMD();

  const [employeeId, setEmployeeId] = useState<string>(initialEmployeeId ?? employees[0]?.id ?? "");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);

  // The default may arrive after the shell mounts. An explicit selection always wins.
  const [selectedType, setSelectedType] = useState<string>();
  const overtimeType = selectedType ?? initialType;
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);

  // Time in & Time out (12-hour split format: HH, MM, AM/PM)
  const [inHour, setInHour] = useState("05");
  const [inMinute, setInMinute] = useState("00");
  const [inPeriod, setInPeriod] = useState<"AM" | "PM">("PM");

  const [outHour, setOutHour] = useState("06");
  const [outMinute, setOutMinute] = useState("00");
  const [outPeriod, setOutPeriod] = useState<"AM" | "PM">("PM");

  const [breakMinutes, setBreakMinutes] = useState<number>(0);
  const [reason, setReason] = useState("");
  const [remark, setRemark] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Approval fields (for direct entry mode)
  const [approvalStatus, setApprovalStatus] = useState<OvertimeStatus>("pending");
  const [approverEmployeeId, setApproverEmployeeId] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [approvalDate, setApprovalDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().split("T")[0];
  });

  // Helper converting 12h to 24h
  const to24h = (h: string, m: string, p: "AM" | "PM") => {
    let numH = parseInt(h, 10) || 12;
    if (p === "PM" && numH < 12) numH += 12;
    if (p === "AM" && numH === 12) numH = 0;
    return `${String(numH).padStart(2, "0")}:${m.padStart(2, "0")}:00`;
  };

  const timeIn24 = useMemo(() => to24h(inHour, inMinute, inPeriod), [inHour, inMinute, inPeriod]);
  const timeOut24 = useMemo(() => to24h(outHour, outMinute, outPeriod), [outHour, outMinute, outPeriod]);

  // Calculated duration
  const calculatedHours = useMemo(() => {
    return calcOvertimeHours(fromDate, toDate, timeIn24, timeOut24, breakMinutes);
  }, [fromDate, toDate, timeIn24, timeOut24, breakMinutes]);

  const selectedEmployee = useMemo(() => {
    return employees.find((e) => e.id === employeeId) || null;
  }, [employees, employeeId]);

  const filteredEmployees = useMemo(() =>
    employees.filter(employee => matchLeaveEmployee(employee, employeeSearchQuery)),
  [employees, employeeSearchQuery]);


  const handleSave = useCallback(async () => {
    if (saving) return;
    if (!canSubmit) {
      toast(appUiText("Error"), appUiText("Employees cannot request overtime. Only Managers, BU Admins, and Super Admins can submit overtime."), "error");
      return;
    }

    if (!employeeId) {
      toast(appUiText("Error"), appUiText("Please select an employee"), "error");
      return;
    }
    if (!reason.trim()) {
      toast(appUiText("Error"), appUiText("Please provide a reason for the overtime"), "error");
      return;
    }
    if (calculatedHours <= 0) {
      toast(appUiText("Error"), appUiText("Overtime period must be greater than 0 hours"), "error");
      return;
    }

    setSaving(true);
    try {
      const form: NewOvertimeForm = {
        employee_id: employeeId,
        overtime_type: overtimeType,
        from_date: fromDate,
        to_date: toDate,
        time_in: timeIn24,
        time_out: timeOut24,
        break_minutes: breakMinutes,
        reason,
        remark,
        approval_status: approvalStatus,
        approver_employee_id: approvalStatus === "approved" ? approverEmployeeId || null : null,
        rejection_reason: approvalStatus === "rejected" ? rejectionReason || null : null,
        approval_date: approvalStatus === "approved" ? approvalDate || null : null,
      };

      const res = await createOvertimeRecord({
        form,
        mode: formMode,
        branchId: selectedEmployee?.branch_id || activeBranchId || null,
        file: attachmentFile,
      });

      if (!res.ok) {
        toast(appUiText("Error"), res.error || appUiText("Failed to save overtime"), "error");
        return;
      }

      const empName = selectedEmployee?.display_name || selectedEmployee?.full_name || selectedEmployee?.first_name || "Employee";
      toast(appUiText("Success"), appUiText("Logged {{value0}}h overtime for {{value1}}", { value0: (calculatedHours), value1: (empName) }), "success");
      await onSaved?.();
      onBack();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to save overtime"), "error");
    } finally {
      setSaving(false);
    }
  }, [
    formMode, employeeId, reason, calculatedHours, overtimeType, fromDate, toDate, timeIn24, timeOut24,
    breakMinutes, remark, selectedEmployee, activeBranchId, attachmentFile, onSaved, onBack,
    canSubmit, saving, approvalStatus, approverEmployeeId,
    rejectionReason, approvalDate,
  ]);

  return {
    employeeId, setEmployeeId, employeeSearchQuery, setEmployeeSearchQuery,
    isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, selectedEmployee, filteredEmployees,
    overtimeType, setOvertimeType: setSelectedType, fromDate, setFromDate, toDate, setToDate,
    inHour, setInHour, inMinute, setInMinute, inPeriod, setInPeriod,
    outHour, setOutHour, outMinute, setOutMinute, outPeriod, setOutPeriod,
    breakMinutes, setBreakMinutes, calculatedHours, reason, setReason,
    remark, setRemark, attachmentFile, setAttachmentFile, saving, handleSave,
    approvalStatus, setApprovalStatus,
    approverEmployeeId, setApproverEmployeeId,
    rejectionReason, setRejectionReason,
    approvalDate, setApprovalDate,
  };
}
