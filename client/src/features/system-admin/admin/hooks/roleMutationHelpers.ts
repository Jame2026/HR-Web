import { api } from "@/shared/lib/apiClient";
import type { AppRole, RoleFormState } from "../types";
import { BLANK_ROLE, SCOPE_OVERRIDES, CATEGORY_PRESETS, ROLE_CATEGORIES, getRoleCategoryKey } from "../constants";

export function buildInitialNewRole(
  defaultCategoryKey: string | null | undefined,
  defaultBranchId: string | null | undefined,
  defaultWorkLocationId: string | null | undefined,
  isSuperAdmin: boolean,
  userBranchId?: string | null,
  targetBranch?: string | null,
  selectedBranchId?: string | null
): RoleFormState {
  const catKey =
    defaultCategoryKey && ROLE_CATEGORIES.some((c) => c.key === defaultCategoryKey)
      ? defaultCategoryKey
      : "line_manager";
  const preset = CATEGORY_PRESETS[catKey] || CATEGORY_PRESETS.line_manager;

  const initialBranch = !isSuperAdmin
    ? userBranchId || targetBranch || null
    : defaultBranchId !== undefined
    ? defaultBranchId
    : selectedBranchId && !selectedBranchId.startsWith("site:") && selectedBranchId !== "all"
    ? selectedBranchId
    : null;

  const initialSite = !isSuperAdmin
    ? defaultWorkLocationId || null
    : defaultWorkLocationId !== undefined
    ? defaultWorkLocationId
    : selectedBranchId && selectedBranchId.startsWith("site:")
    ? selectedBranchId.substring(5)
    : null;

  return {
    ...BLANK_ROLE,
    category: catKey,
    color: preset.color,
    is_admin: preset.is_admin,
    allowed_modules: [...preset.allowed_modules],
    description: preset.description,
    branch_id: initialBranch,
    branch_ids: initialBranch ? [initialBranch] : [],
    work_location_id: initialSite,
    ...preset.scopes,
  };
}

export function buildInitialEditRole(r: AppRole): RoleFormState {
  const cat = r.category || getRoleCategoryKey(r);
  let bIds = r.branch_ids || [];
  if (!bIds.length && r.branch_id) {
    bIds = r.branch_id.includes(",")
      ? r.branch_id.split(",").map((s) => s.trim()).filter(Boolean)
      : [r.branch_id];
  }
  try {
    const buMap = JSON.parse(localStorage.getItem("hrm_role_bu_map") || "{}");
    if (buMap[r.id] && Array.isArray(buMap[r.id]) && buMap[r.id].length > 0) {
      bIds = buMap[r.id];
    }
  } catch (_e) {
    /* ignore */
  }

  return {
    name: r.name,
    category: cat,
    description: r.description || "",
    color: r.color,
    is_admin: r.is_admin,
    branch_id: bIds.length === 1 ? bIds[0] : null,
    branch_ids: bIds,
    work_location_id: r.work_location_id || null,
    allowed_modules: [...r.allowed_modules],
    ...(Object.fromEntries(
      SCOPE_OVERRIDES.map((o) => {
        let localVal;
        try {
          const allLocal = JSON.parse(localStorage.getItem("hrm_role_custom_scopes") || "{}");
          localVal = allLocal[r.id]?.[o.key];
        } catch (_e) {
          /* ignore */
        }
        return [o.key, r[o.key] ?? localVal ?? false];
      })
    ) as unknown as Omit<
      RoleFormState,
      | "name"
      | "category"
      | "description"
      | "color"
      | "is_admin"
      | "branch_id"
      | "work_location_id"
      | "allowed_modules"
    >),
  };
}

export function buildInitialCloneRole(
  r: AppRole,
  targetBranchId: string | null | undefined,
  isSuperAdmin: boolean,
  userBranchId?: string | null,
  targetBranch?: string | null,
  selectedBranchId?: string | null
): RoleFormState {
  const effectiveTarget =
    targetBranchId ||
    (!isSuperAdmin
      ? userBranchId || targetBranch
      : selectedBranchId && selectedBranchId !== "all"
      ? selectedBranchId
      : null);
  const cat = r.category || getRoleCategoryKey(r);
  return {
    name: `${r.name} (${r.branch_name ? "Copy" : "Custom"})`,
    category: cat,
    description: r.description ? `${r.description} (Customized for BU)` : "",
    color: r.color,
    is_admin: false,
    branch_id: effectiveTarget || null,
    branch_ids: effectiveTarget ? [effectiveTarget] : [],
    work_location_id: null,
    allowed_modules: [...r.allowed_modules],
    ...(Object.fromEntries(SCOPE_OVERRIDES.map((o) => [o.key, r[o.key]])) as unknown as Omit<
      RoleFormState,
      | "name"
      | "category"
      | "description"
      | "color"
      | "is_admin"
      | "branch_id"
      | "work_location_id"
      | "allowed_modules"
    >),
  };
}

export function validateRoleSave(
  roleForm: RoleFormState,
  editingRole: AppRole | null,
  isSuperAdmin: boolean,
  userBranchId?: string | null,
  targetBranch?: string | null
): string | null {
  if (!roleForm.name.trim()) {
    return "Role name is required";
  }
  if (!isSuperAdmin && editingRole && (editingRole.is_admin || editingRole.name === "Super Admin")) {
    return "Only Super Admin can modify the Super Admin role";
  }
  if (!isSuperAdmin && editingRole && !editingRole.branch_id) {
    return "Global system roles cannot be modified by BU Admin. Use 'Customize for BU' instead.";
  }
  if (
    !isSuperAdmin &&
    editingRole &&
    editingRole.branch_id !== userBranchId &&
    editingRole.branch_id !== targetBranch
  ) {
    return "You can only modify roles inside your own Business Unit";
  }
  return null;
}

export function validateRoleDelete(
  targetRole: AppRole | undefined,
  isSuperAdmin: boolean,
  userBranchId?: string | null,
  targetBranch?: string | null
): string | null {
  if (targetRole && (targetRole.is_admin || targetRole.name === "Super Admin")) {
    return "The Super Admin role cannot be deleted";
  }
  if (!isSuperAdmin && targetRole && !targetRole.branch_id) {
    return "Global system roles cannot be deleted by BU Admin";
  }
  if (
    !isSuperAdmin &&
    targetRole &&
    targetRole.branch_id !== userBranchId &&
    targetRole.branch_id !== targetBranch
  ) {
    return "You can only delete roles inside your own Business Unit";
  }
  return null;
}

export function buildRolePayload(
  roleForm: RoleFormState,
  isSuperAdmin: boolean,
  userBranchId?: string | null,
  targetBranch?: string | null
) {
  const selectedBUs = roleForm.branch_ids || (roleForm.branch_id ? [roleForm.branch_id] : []);
  const effectiveBranchId = !isSuperAdmin
    ? userBranchId || targetBranch || null
    : selectedBUs.length === 1
    ? selectedBUs[0]
    : null;

  const categoryKey = roleForm.category || "admin";
  const payload = {
    name: roleForm.name.trim(),
    category: categoryKey,
    description: roleForm.description.trim(),
    color: roleForm.color,
    is_admin: isSuperAdmin ? roleForm.is_admin : false,
    branch_id: effectiveBranchId,
    work_location_id: roleForm.work_location_id || null,
    allowed_modules: isSuperAdmin && roleForm.is_admin ? ["*"] : roleForm.allowed_modules,
    ...Object.fromEntries(SCOPE_OVERRIDES.map((o) => [o.key, roleForm[o.key]])),
    updated_at: new Date().toISOString(),
  };

  return { payload, categoryKey, selectedBUs };
}

function stripUnsupportedColumns(payload: any) {
  const fallback = { ...payload };
  delete fallback.category;
  delete fallback.candidate_approval_ceo_sign;
  delete fallback.candidate_approval_hr_sign;
  delete fallback.candidate_approval_director_sign;
  delete fallback.candidate_approval_chairwoman_sign;
  delete fallback.candidates_manage;
  delete fallback.leave_manager_endorse;
  delete fallback.leave_bu_admin_endorse;
  return fallback;
}

export async function executeRoleSave(
  payload: any,
  editingRoleId?: number | null
): Promise<{ error: any; savedRoleId?: number }> {
  let error;
  let savedRoleId = editingRoleId;

  // Role definitions are written through the server (global administrators only). A 400 means the payload had a
  // column the schema does not know; retry once without the optional columns, as the Supabase version did.
  const save = async (body: Record<string, any>) =>
    editingRoleId
      ? api.patch<{ id: number }>(`/auth/admin/app-roles/${editingRoleId}`, body)
      : api.post<{ id: number }>("/auth/admin/app-roles", body);
  try {
    let saved: { id: number };
    try {
      saved = await save(payload);
    } catch (err: any) {
      if (err?.statusCode !== 400) throw err;
      saved = await save(stripUnsupportedColumns(payload));
    }
    savedRoleId = editingRoleId || saved?.id;
  } catch (err: any) {
    error = { message: err?.message || "Failed to save role" };
  }

  return { error, savedRoleId: savedRoleId || undefined };
}

export function syncRoleLocalStorageOnSave(
  savedRoleId: number,
  categoryKey: string,
  selectedBUs: string[],
  roleForm: RoleFormState
) {
  try {
    const catMap = JSON.parse(localStorage.getItem("hrm_role_category_map") || "{}");
    catMap[savedRoleId] = categoryKey;
    localStorage.setItem("hrm_role_category_map", JSON.stringify(catMap));
  } catch (_e) {
    /* ignore */
  }

  try {
    const buMap = JSON.parse(localStorage.getItem("hrm_role_bu_map") || "{}");
    buMap[savedRoleId] = selectedBUs;
    localStorage.setItem("hrm_role_bu_map", JSON.stringify(buMap));
  } catch (_e) {
    /* ignore */
  }

  try {
    const allLocal = JSON.parse(localStorage.getItem("hrm_role_custom_scopes") || "{}");
    allLocal[savedRoleId] = {
      ...(allLocal[savedRoleId] || {}),
      candidate_approval_ceo_sign: roleForm.candidate_approval_ceo_sign,
      candidate_approval_hr_sign: roleForm.candidate_approval_hr_sign,
      candidate_approval_director_sign: roleForm.candidate_approval_director_sign,
      candidate_approval_chairwoman_sign: roleForm.candidate_approval_chairwoman_sign,
      candidates_manage: roleForm.candidates_manage,
      leave_manager_endorse: roleForm.leave_manager_endorse,
      leave_bu_admin_endorse: roleForm.leave_bu_admin_endorse,
    };
    localStorage.setItem("hrm_role_custom_scopes", JSON.stringify(allLocal));
  } catch (_e) {
    /* ignore */
  }
}

export function syncRoleLocalStorageOnDelete(roleId: number) {
  try {
    const catMap = JSON.parse(localStorage.getItem("hrm_role_category_map") || "{}");
    delete catMap[roleId];
    localStorage.setItem("hrm_role_category_map", JSON.stringify(catMap));
  } catch (_e) {
    /* ignore */
  }

  try {
    const buMap = JSON.parse(localStorage.getItem("hrm_role_bu_map") || "{}");
    delete buMap[roleId];
    localStorage.setItem("hrm_role_bu_map", JSON.stringify(buMap));
  } catch (_e) {
    /* ignore */
  }
}
