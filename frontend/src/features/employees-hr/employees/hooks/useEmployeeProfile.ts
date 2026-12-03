import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, useCallback, type SetStateAction } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uploadMediaToS3, deleteS3File, getS3KeyFromUrl } from "@/lib/s3-storage";
import { usePermissions } from "@/features/auth";
import { useAuth } from "@/features/auth";
import { executeSaveEmployeeProfile } from "./saveEmployeeProfile";
import { loadEmployeeRelations } from "./employeeProfileLoader";
import type { Employee, ReportEntry } from "../types";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Rebase untouched fields only; overlapping server edits require explicit review.
export function rebaseEmployeeDraft(baseline: Employee, draft: Partial<Employee>, latest: Employee) {
  const form: Partial<Employee> = { ...latest };
  const conflicts: (keyof Employee)[] = [];
  for (const key of Object.keys(draft) as (keyof Employee)[]) {
    if (sameValue(draft[key], baseline[key])) continue;
    Object.assign(form, { [key]: draft[key] });
    if (!sameValue(baseline[key], latest[key]) && !sameValue(draft[key], latest[key])) conflicts.push(key);
  }
  return { form, conflicts };
}

export function useEmployeeProfile(id: string | undefined) {
  const { role, isAdmin, canEdit: permsCanEdit, isReadOnly, canViewSalary } = usePermissions();
  const { user } = useAuth();
  const canEdit = permsCanEdit && (isAdmin || !!role?.employees_manage) && !isReadOnly;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditingState] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [manager, setManager] = useState<ReportEntry | null>(null);
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<any[]>([]);
  const [form, setFormState] = useState<Partial<Employee>>({});
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [userManagementUsers, setUserManagementUsers] = useState<any[]>([]);
  const [managersList, setManagersList] = useState<ReportEntry[]>([]);
  const loadRequestId = useRef(0);
  const inFlight = useRef<{ id: string; requestId: number; promise: Promise<void> } | null>(null);
  const profile = useRef({ employee: null as Employee | null, form: {} as Partial<Employee>, editing: false, conflicts: new Set<keyof Employee>() });

  const setForm = useCallback((value: SetStateAction<Partial<Employee>>) => {
    const next = typeof value === "function" ? value(profile.current.form) : value;
    profile.current.form = next;
    setFormState(next);
  }, []);

  const setEditing = useCallback((value: SetStateAction<boolean>) => {
    const next = typeof value === "function" ? value(profile.current.editing) : value;
    if (next !== profile.current.editing) {
      setForm(profile.current.employee || {});
      profile.current.conflicts.clear();
    }
    profile.current.editing = next;
    setEditingState(next);
  }, [setForm]);

  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [workSites, setWorkSites] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [hasBiometricDevice, setHasBiometricDevice] = useState(false);

  useEffect(() => {
    api.get<{ id: string; name: string }[]>("/reference/branches").then(setBranches).catch(() => setBranches([]));
    api.get<{ id: string; name: string; branch_id: string }[]>("/reference/work-locations").then(setWorkSites).catch(() => setWorkSites([]));
  }, []);

  const performLoad = useCallback(async (empId: string, requestId: number) => {
    const initialLoad = profile.current.employee?.id !== empId;
    if (initialLoad) {
      setLoading(true);
      setEmployee(null);
      setManager(null);
      profile.current.employee = null;
      setEditing(false);
      setForm({});
    }
    let emp: any;
    try {
      emp = await api.get<any>(`/employees/${encodeURIComponent(empId)}`);
    } catch {
      if (requestId === loadRequestId.current) {
        if (initialLoad) toast(appUiText("Not found"), appUiText("Employee could not be loaded"), "error");
        setLoading(false);
      }
      return;
    }

    if (requestId !== loadRequestId.current) return;

    if (!emp) {
      if (initialLoad) toast(appUiText("Not found"), appUiText("Employee not found"), "error");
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
      ? assignedShift.name || "Working shift"
      : "";
    const resolvedEmp: Employee = { ...emp, working_shift_name: workingShiftName, nssf_info: nssfInfo };

    if (emp.branch_id) {
      await api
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

    if (requestId !== loadRequestId.current) return;
    const rels = await loadEmployeeRelations(empId, emp).catch(() => null);
    if (requestId !== loadRequestId.current) return;

    const previous = profile.current.employee;
    if (profile.current.editing && previous?.id === empId) {
      const rebased = rebaseEmployeeDraft(previous, profile.current.form, resolvedEmp);
      rebased.conflicts.forEach((key) => profile.current.conflicts.add(key));
      setForm(rebased.form);
    } else {
      profile.current.conflicts.clear();
      setForm(resolvedEmp);
    }
    profile.current.employee = resolvedEmp;
    setEmployee(resolvedEmp);
    setManager((previousManager) => {
      const candidate = rels ? rels.manager : previousManager;
      return emp.reports_to && candidate?.id === emp.reports_to ? candidate : null;
    });
    if (rels || initialLoad) {
      setReports(rels?.reports || []);
      setAllEmployees(rels?.allEmployees || []);
      setUserManagementUsers(rels?.userManagementUsers || []);
      setManagersList(rels?.managersList || []);
      setInterviews(rels?.interviews || []);
      setLeaveRequests(rels?.leaveRequests || []);
      setPayrollRecords(rels?.payrollRecords || []);
    }

    setLoading(false);
  }, [setEditing, setForm]);

  const loadEmployee = useCallback((empId: string): Promise<void> => {
    if (inFlight.current?.id === empId && inFlight.current.requestId === loadRequestId.current) {
      return inFlight.current.promise;
    }
    const requestId = ++loadRequestId.current;
    const promise = performLoad(empId, requestId).finally(() => {
      if (inFlight.current?.requestId === requestId) inFlight.current = null;
    });
    inFlight.current = { id: empId, requestId, promise };
    return promise;
  }, [performLoad]);

  useEffect(() => {
    if (!id) return;
    let disposed = false;
    let refreshing = false;
    let queued = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;

    const refresh = async () => {
      debounce = undefined;
      if (disposed) return;
      refreshing = true;
      try {
        // A mutation arriving during a load must be read after that load finishes.
        const pending = inFlight.current;
        if (pending?.id === id) await pending.promise;
        if (!disposed) await loadEmployee(id);
      } finally {
        refreshing = false;
        if (queued && !disposed) {
          queued = false;
          schedule();
        }
      }
    };
    const schedule = (mutation = false) => {
      if (disposed) return;
      if (refreshing) {
        if (mutation) queued = true;
        return;
      }
      clearTimeout(debounce);
      debounce = setTimeout(() => { void refresh(); }, 150);
    };
    const onMovement = (event: Event) => {
      if ((event as CustomEvent<{ employee_id?: string }>).detail?.employee_id === id) schedule(true);
    };
    const onFocus = () => {
      if (document.visibilityState === "visible") schedule();
    };
    const onVisibility = () => {
      clearInterval(interval);
      interval = undefined;
      if (document.visibilityState === "visible") {
        onFocus();
        interval = setInterval(onFocus, 60_000);
      } else {
        clearTimeout(debounce);
      }
    };

    void loadEmployee(id);
    if (document.visibilityState === "visible") interval = setInterval(onFocus, 60_000);
    window.addEventListener("employee-movement-created", onMovement);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disposed = true;
      clearTimeout(debounce);
      clearInterval(interval);
      window.removeEventListener("employee-movement-created", onMovement);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      loadRequestId.current += 1;
    };
  }, [id, loadEmployee]);

  const saveChanges = useCallback(async () => {
    if (!id || !canEdit) return;
    if (inFlight.current?.id === id) await inFlight.current.promise;
    const current = profile.current;
    if (!current.employee || current.employee.id !== id) return;
    const hasConflict = [...current.conflicts].some((key) => !sameValue(current.form[key], current.employee?.[key]));
    if (hasConflict) {
      toast(appUiText("Profile changed"), appUiText("This employee changed while you were editing. Cancel editing and review the current details before saving."), "warning");
      return;
    }
    await executeSaveEmployeeProfile({
      id,
      employee: current.employee,
      form: current.form,
      user,
      roleName: role?.name,
      toast,
      loadEmployee,
      setSaving,
      setEditing,
    });
  }, [id, canEdit, user, role?.name, loadEmployee, setEditing]);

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
