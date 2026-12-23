import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { INITIAL_EMPLOYEE_FORM } from "../constants";
import type { Employee, EmployeeFormState, AppRole } from "../types";
import { toEmployeeEditForm } from "./employeeEditFormMapper";
import { useEmployeeAccountActions } from "./useEmployeeAccountActions";
import { useEmployeeStatusActions } from "./useEmployeeStatusActions";
import { useEmployeeFormSubmission } from "./useEmployeeFormSubmission";

const SCHEDULE_TIMEOUT_MS = 15000;

interface UseEmployeesMutationsProps {
  actorName: string;
  roleName: string;
  targetBranch: string | null;
  roles: AppRole[];
  loadEmployees: () => void;
}

export function useEmployeesMutations({
  actorName,
  roleName,
  targetBranch,
  roles,
  loadEmployees,
}: UseEmployeesMutationsProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [phoneAccountEmployee, setPhoneAccountEmployee] = useState<Employee | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(INITIAL_EMPLOYEE_FORM);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleLoadFailed, setScheduleLoadFailed] = useState(false);
  const openEmployeeIdRef = useRef<string | null>(null);
  const { submitting, handleAddEmployee } = useEmployeeFormSubmission({ scheduleLoadFailed, form, targetBranch, actorName, roleName, loadEmployees, editingEmployeeId, setShowAddModal, setEditingEmployeeId, setForm });
  const { invitingId, inviteUser, setUpPhoneUser } = useEmployeeAccountActions({ roles, actorName, roleName, loadEmployees });
  const { deletingId, deleteEmployee, disableEmployee, deactivateEmployee } = useEmployeeStatusActions({ actorName, roleName, loadEmployees });

  const handleOpenEditModal = useCallback(
    (emp: Employee) => {
      openEmployeeIdRef.current = emp.id;
      const isCurrent = () => openEmployeeIdRef.current === emp.id;
      setEditingEmployeeId(emp.id);
      setScheduleLoadFailed(false);
      setScheduleLoading(Boolean(emp.id));
      setForm(toEmployeeEditForm(emp));
      setShowAddModal(true);
      if (emp.id) {
        api.get<any>(`/reference/managed-shifts/employee/${encodeURIComponent(emp.id)}`).then((data) => {
          if (data?.shift_id && isCurrent()) setForm((prev) => ({ ...prev, working_shift_id: data.shift_id }));
        }).catch(() => {});
        api.get<{ schedule_template_id: string | null; effective_from?: string | null; effective_to?: string | null }>(`/attendance/employees/${encodeURIComponent(emp.id)}/schedule-template`, { signal: AbortSignal.timeout(SCHEDULE_TIMEOUT_MS) }).then((data) => {
          if (!isCurrent()) return;
          setForm((prev) => ({
            ...prev,
            schedule_template_id: data?.schedule_template_id || "",
            schedule_effective_from: data?.effective_from || "",
            schedule_effective_to: data?.effective_to || "",
          }));
        }).catch(() => {
          if (isCurrent()) setScheduleLoadFailed(true);
        }).finally(() => {
          if (isCurrent()) setScheduleLoading(false);
        });
      }
    },
    [setForm, setShowAddModal]
  );

  const handleCloseModal = useCallback(() => {
    openEmployeeIdRef.current = null;
    setScheduleLoading(false);
    setScheduleLoadFailed(false);
    setShowAddModal(false);
    setEditingEmployeeId(null);
    setForm(INITIAL_EMPLOYEE_FORM);
  }, [setForm, setShowAddModal]);


  return {
    showAddModal,
    setShowAddModal,
    editingEmployeeId,
    setEditingEmployeeId,
    handleOpenEditModal,
    handleCloseModal,
    phoneAccountEmployee,
    setPhoneAccountEmployee,
    form,
    setForm,
    submitting,
    scheduleLoading,
    invitingId,
    deletingId,
    handleAddEmployee,
    inviteUser,
    setUpPhoneUser,
    deleteEmployee,
    disableEmployee,
    deactivateEmployee,
  };
}

