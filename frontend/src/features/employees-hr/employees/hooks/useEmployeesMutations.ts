import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { INITIAL_EMPLOYEE_FORM } from "../constants";
import type { Employee, EmployeeFormState, AppRole } from "../types";
import { toEmployeeEditForm } from "./employeeEditFormMapper";
import { useEmployeeAccountActions } from "./useEmployeeAccountActions";
import { useEmployeeStatusActions } from "./useEmployeeStatusActions";
import { useEmployeeFormSubmission } from "./useEmployeeFormSubmission";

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
  const { submitting, handleAddEmployee } = useEmployeeFormSubmission({ form, targetBranch, actorName, roleName, loadEmployees, editingEmployeeId, setShowAddModal, setEditingEmployeeId, setForm });
  const { invitingId, inviteUser, setUpPhoneUser } = useEmployeeAccountActions({ roles, actorName, roleName, loadEmployees });
  const { deletingId, deleteEmployee, disableEmployee, deactivateEmployee } = useEmployeeStatusActions({ actorName, roleName, loadEmployees });

  const handleOpenEditModal = useCallback(
    (emp: Employee) => {
      setEditingEmployeeId(emp.id);
      setForm(toEmployeeEditForm(emp));
      setShowAddModal(true);
      if (emp.id) {
        api.get<any>(`/reference/managed-shifts/employee/${encodeURIComponent(emp.id)}`).then((data) => {
          if (data?.shift_id) setForm((prev) => ({ ...prev, working_shift_id: data.shift_id }));
        }).catch(() => {});
        api.get<{ schedule_template_id: string | null; effective_from?: string | null; effective_to?: string | null }>(`/attendance/employees/${encodeURIComponent(emp.id)}/schedule-template`).then((data) => {
          setForm((prev) => ({
            ...prev,
            schedule_template_id: data?.schedule_template_id || "",
            schedule_effective_from: data?.effective_from || "",
            schedule_effective_to: data?.effective_to || "",
          }));
        }).catch(() => {});
      }
    },
    [setForm, setShowAddModal]
  );

  const handleCloseModal = useCallback(() => {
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

