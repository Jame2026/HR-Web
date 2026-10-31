import { useState, useCallback } from "react";
import { invalidatePermissionsCache } from "@/hooks/usePermissions";
import type { AppRole, RoleFormState } from "../types";
import { BLANK_ROLE } from "../constants";
import {
  buildInitialNewRole,
  buildInitialEditRole,
  buildInitialCloneRole,
  validateRoleSave,
  validateRoleDelete,
  buildRolePayload,
  executeRoleSave,
  syncRoleLocalStorageOnSave,
  syncRoleLocalStorageOnDelete,
} from "./roleMutationHelpers";
import { api } from "@/shared/lib/apiClient";

interface UseAdminRoleMutationsProps {
  roles: AppRole[];
  isSuperAdmin: boolean;
  userBranchId?: string | null;
  targetBranch?: string | null;
  selectedBranchId?: string | null;
  showToast: (msg: string, type?: "ok" | "err") => void;
  loadData: () => Promise<void>;
}

export function useAdminRoleMutations({
  roles,
  isSuperAdmin,
  userBranchId,
  targetBranch,
  selectedBranchId,
  showToast,
  loadData,
}: UseAdminRoleMutationsProps) {
  const [editingRole, setEditingRole] = useState<AppRole | null>(null);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleForm, setRoleForm] = useState<RoleFormState>(BLANK_ROLE);
  const [savingRole, setSavingRole] = useState(false);

  const openNewRole = useCallback(
    (defaultCategoryKey?: string | null, defaultBranchId?: string | null, defaultWorkLocationId?: string | null) => {
      setEditingRole(null);
      setRoleForm(
        buildInitialNewRole(
          defaultCategoryKey,
          defaultBranchId,
          defaultWorkLocationId,
          isSuperAdmin,
          userBranchId,
          targetBranch,
          selectedBranchId
        )
      );
      setShowRoleForm(true);
    },
    [isSuperAdmin, userBranchId, targetBranch, selectedBranchId]
  );

  const openEditRole = useCallback((r: AppRole) => {
    setEditingRole(r);
    setRoleForm(buildInitialEditRole(r));
    setShowRoleForm(true);
  }, []);

  const cloneRoleToBU = useCallback(
    (r: AppRole, targetBranchId?: string | null) => {
      setEditingRole(null);
      setRoleForm(
        buildInitialCloneRole(
          r,
          targetBranchId,
          isSuperAdmin,
          userBranchId,
          targetBranch,
          selectedBranchId
        )
      );
      setShowRoleForm(true);
    },
    [isSuperAdmin, userBranchId, targetBranch, selectedBranchId]
  );

  const saveRole = useCallback(async () => {
    const validationError = validateRoleSave(roleForm, editingRole, isSuperAdmin, userBranchId, targetBranch);
    if (validationError) {
      showToast(validationError, "err");
      return;
    }

    setSavingRole(true);
    const { payload, categoryKey, selectedBUs } = buildRolePayload(
      roleForm,
      isSuperAdmin,
      userBranchId,
      targetBranch
    );

    const { error, savedRoleId } = await executeRoleSave(payload, editingRole?.id);

    if (savedRoleId) {
      syncRoleLocalStorageOnSave(savedRoleId, categoryKey, selectedBUs, roleForm);
    }

    setSavingRole(false);
    if (error) {
      showToast(error.message || "Failed to save role", "err");
      return;
    }

    showToast(editingRole ? "Role updated!" : "Role created!");
    setShowRoleForm(false);
    invalidatePermissionsCache();
    loadData();
  }, [roleForm, editingRole, isSuperAdmin, userBranchId, targetBranch, showToast, loadData]);

  const deleteRole = useCallback(
    async (id: number) => {
      const targetRole = roles.find((r) => r.id === id);
      const validationError = validateRoleDelete(targetRole, isSuperAdmin, userBranchId, targetBranch);
      if (validationError) {
        showToast(validationError, "err");
        return;
      }

      const { error } = await api.delete(`/auth/admin/app-roles/${id}`).then(() => ({ error: null as any })).catch((err) => ({ error: err }));
      if (error) {
        showToast(error.message || "Failed to delete role", "err");
        return;
      }

      if (id) {
        syncRoleLocalStorageOnDelete(id);
      }

      showToast("Role deleted");
      invalidatePermissionsCache();
      loadData();
    },
    [roles, isSuperAdmin, userBranchId, targetBranch, showToast, loadData]
  );

  return {
    editingRole,
    showRoleForm,
    setShowRoleForm,
    roleForm,
    setRoleForm,
    savingRole,
    openNewRole,
    openEditRole,
    cloneRoleToBU,
    saveRole,
    deleteRole,
  };
}
