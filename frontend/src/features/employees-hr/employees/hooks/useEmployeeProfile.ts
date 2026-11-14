import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uploadMediaToS3 } from "@/lib/s3-storage";
import { usePermissions } from "@/features/auth";
import { useAuth } from "@/features/auth";
import { executeSaveEmployeeProfile } from "./saveEmployeeProfile";
import { loadEmployeeRelations } from "./employeeProfileLoader";
import type { Employee, ReportEntry } from "../types";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

export function useEmployeeProfile(id: string | undefined) {
  const { role, isAdmin, canEdit: permsCanEdit, isReadOnly, canViewSalary } = usePermissions();
  const { user } = useAuth();
  const canEdit = permsCanEdit && (isAdmin || !!role?.employees_manage) && !isReadOnly;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [manager, setManager] = useState<ReportEntry | null>(null);
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<any[]>([]);
  const [form, setForm] = useState<Partial<Employee>>({});
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [userManagementUsers, setUserManagementUsers] = useState<any[]>([]);
  const [managersList, setManagersList] = useState<ReportEntry[]>([]);
  const loadRequestId = useRef(0);

  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [workSites, setWorkSites] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [hasBiometricDevice, setHasBiometricDevice] = useState(false);

  useEffect(() => {
    api.get<{ id: string; name: string }[]>("/reference/branches").then(setBranches).catch(() => setBranches([]));
    api.get<{ id: string; name: string; branch_id: string }[]>("/reference/work-locations").then(setWorkSites).catch(() => setWorkSites([]));
  }, []);

  const loadEmployee = useCallback(async (empId: string) => {
    setLoading(true);
    setEmployee(null);
    setManager(null);
    const requestId = ++loadRequestId.current;
    let emp: any;
    try {
      emp = await api.get<any>(`/employees/${encodeURIComponent(empId)}`);
    } catch {
      if (requestId === loadRequestId.current) {
        toast(appUiText("Not found"), appUiText("Employee could not be loaded"), "error");
        setLoading(false);
      }
      return;
    }

    if (requestId !== loadRequestId.current) return;

    if (!emp) {
      toast(appUiText("Not found"), appUiText("Employee not found"), "error");
      setLoading(false);
      return;
    }

    const nssfInfo = emp.nssf_info || emp.hiring_info?.nssf_info || {
      register_nssf: Boolean(emp.register_nssf || emp.nssf_number),
      identity_code: emp.nssf_number || "",
      joining_date: emp.join_date || new Date().toISOString().slice(0, 10),
      first_name_kh: emp.kh_name ? emp.kh_name.split(" ")[1] || "" : "",
      last_name_kh: emp.kh_name ? emp.kh_name.split(" ")[0] || "" : "",
      first_name_latin: emp.first_name || "",
      last_name_latin: emp.last_name || "",
      monthly_wage_type: "Formula",
      monthly_wage: "Taxable Salary",
      seniority_pension_fund: "",
      remark: "",
      status: "Active",
    };
    const shiftAssignment = await api
      .get<any>(`/reference/managed-shifts/employee/${encodeURIComponent(empId)}`)
      .catch(() => null);
    if (requestId !== loadRequestId.current) return;
    const assignedShift = shiftAssignment?.shift || null;
    const workingShiftName = assignedShift
      ? `${assignedShift.name || "Working shift"} (${String(assignedShift.start_time || "").slice(0, 5)} - ${String(assignedShift.end_time || "").slice(0, 5)})`
      : "";
    const resolvedEmp = { ...emp, working_shift_name: workingShiftName, nssf_info: nssfInfo };
    setEmployee(resolvedEmp as Employee);
    setForm(resolvedEmp as Employee);

    if (emp.branch_id) {
      api
        .get<any[]>("/reference/biometric-devices")
        .then((data) => {
          if (requestId !== loadRequestId.current) return;
          const branchDevices = (data || []).filter((device) => device.branch_id === emp.branch_id);
          if (branchDevices.length === 0) {
            setHasBiometricDevice(false);
            return;
          }
          const matches = branchDevices.some((dev: any) => {
            if (emp.default_work_location_id) {
              return dev.work_location_id === emp.default_work_location_id || !dev.work_location_id;
            }
            return !dev.work_location_id;
          });
          setHasBiometricDevice(matches);
        })
        .catch(() => { if (requestId === loadRequestId.current) setHasBiometricDevice(false); });
    } else {
      setHasBiometricDevice(false);
    }

    const rels = await loadEmployeeRelations(empId, emp).catch(() => null);
    if (requestId !== loadRequestId.current) return;
    setManager(rels && emp.reports_to && rels.manager?.id === emp.reports_to ? rels.manager : null);
    setReports(rels?.reports || []);
    setAllEmployees(rels?.allEmployees || []);
    setUserManagementUsers(rels?.userManagementUsers || []);
    setManagersList(rels?.managersList || []);
    setInterviews(rels?.interviews || []);
    setLeaveRequests(rels?.leaveRequests || []);
    setPayrollRecords(rels?.payrollRecords || []);

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!id) return;
    loadEmployee(id);
    return () => { loadRequestId.current += 1; };
  }, [id, loadEmployee]);

  const saveChanges = useCallback(async () => {
    if (!id || !employee || !canEdit) return;
    await executeSaveEmployeeProfile({
      id,
      employee,
      form,
      user,
      roleName: role?.name,
      toast,
      loadEmployee,
      setSaving,
      setEditing,
    });
  }, [id, employee, canEdit, form, user, role?.name, loadEmployee]);

  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!id || !canEdit) return;
      setUploadingAvatar(true);
      try {
        const media = await uploadMediaToS3(file, `employees/${id}/avatars`);
        const url = media.url;
        await updateEmployee(id, { avatar_url: url });
        setEmployee((prev) => (prev ? { ...prev, avatar_url: url } : prev));
        toast(appUiText("Avatar updated"), appUiText("Profile picture stored on AWS S3"), "success");
      } catch (err) {
        toast(appUiText("Upload failed"), err instanceof Error ? err.message : appUiText("Could not upload avatar to AWS S3"), "error");
      }
      setUploadingAvatar(false);
    },
    [id, canEdit]
  );

  return {
    canEdit,
    canViewSalary,
    employee: employee?.id === id ? employee : null,
    loading: loading || Boolean(employee && employee.id !== id),
    editing,
    setEditing,
    saving,
    uploadingAvatar,
    manager,
    reports,
    interviews,
    leaveRequests,
    payrollRecords,
    form,
    setForm,
    allEmployees,
    userManagementUsers,
    managersList,
    branches,
    workSites,
    hasBiometricDevice,
    loadEmployee,
    saveChanges,
    uploadAvatar,
  };
}
