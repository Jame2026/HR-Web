import type { RoleFormState } from "../types";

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
