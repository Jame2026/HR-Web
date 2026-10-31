import type { AppRole, UserAssignment, AuthAccountsResult } from "../types";
import { getRoleCategoryKey, getShortBuName } from "../constants";
import { phoneToSyntheticEmail, isPhoneSyntheticEmail, syntheticEmailToPhone, normalizePhone } from "@/lib/phoneUtils";

export function buildEnrichedRoles(
  rawRoles: any[],
  branchesList: any[],
  locationsMap: Map<string, any>
): AppRole[] {
  let catMap: Record<number, string> = {};
  let buMap: Record<number, string[]> = {};
  try {
    catMap = JSON.parse(localStorage.getItem("hrm_role_category_map") || "{}");
    buMap = JSON.parse(localStorage.getItem("hrm_role_bu_map") || "{}");
  } catch (_e) {
    /* ignore */
  }

  return rawRoles.map((r) => {
    let bIds: string[] = [];
    if (buMap[r.id] && Array.isArray(buMap[r.id]) && buMap[r.id].length > 0) {
      bIds = buMap[r.id];
    } else if (r.branch_ids && Array.isArray(r.branch_ids)) {
      bIds = r.branch_ids;
    } else if (r.branch_id) {
      bIds = r.branch_id.includes(",")
        ? r.branch_id.split(",").map((s: string) => s.trim()).filter(Boolean)
        : [r.branch_id];
    }

    let bName = null;
    if (bIds.length === 1) {
      const raw = branchesList.find((b) => b.id === bIds[0])?.name;
      bName = raw ? getShortBuName(raw) : null;
    } else if (bIds.length > 1) {
      const names = bIds
        .map((id: string) => branchesList.find((b) => b.id === id)?.name)
        .filter(Boolean)
        .map((n: string) => getShortBuName(n));
      bName = names.length > 0 ? names.join(", ") : `${bIds.length} BUs`;
    } else if (r.branch_id) {
      const raw = branchesList.find((b) => b.id === r.branch_id)?.name;
      bName = raw ? getShortBuName(raw) : null;
    }

    const sName = r.work_location_id ? locationsMap.get(r.work_location_id)?.name : null;
    const roleCategory = r.category || catMap[r.id] || getRoleCategoryKey(r);
    return {
      ...r,
      branch_ids: bIds,
      category: roleCategory,
      branch_name: bName || null,
      site_name: sName || null,
    };
  });
}

export function filterVisibleRoles(
  enrichedRoles: AppRole[],
  isSuperAdmin: boolean,
  effectiveBranch: string | null
): AppRole[] {
  if (!isSuperAdmin && effectiveBranch) {
    return enrichedRoles.filter((r) => {
      if (!r.branch_id && (!r.branch_ids || r.branch_ids.length === 0)) return true;
      return r.branch_ids?.includes(effectiveBranch) || r.branch_id === effectiveBranch;
    });
  }
  return enrichedRoles;
}

export function buildEmployeeLookupMap(rawEmployees: any[]): Map<string, any> {
  const employeeMap = new Map();
  (rawEmployees || []).forEach((e: any) => {
    if (e.user_id) {
      employeeMap.set(`user:${e.user_id}`, e);
    }
    if (e.email) {
      employeeMap.set(e.email.toLowerCase(), e);
      if (isPhoneSyntheticEmail(e.email)) {
        const raw = syntheticEmailToPhone(e.email);
        employeeMap.set(raw, e);
        const clean = normalizePhone(raw);
        if (clean) {
          employeeMap.set(clean, e);
          employeeMap.set(phoneToSyntheticEmail(clean), e);
        }
      }
    }
    if (e.phone) {
      employeeMap.set(e.phone.trim().toLowerCase(), e);
      const clean = normalizePhone(e.phone);
      if (clean) {
        employeeMap.set(clean, e);
        employeeMap.set(phoneToSyntheticEmail(clean), e);
      }
      const digits = e.phone.replace(/\D/g, "");
      if (digits) {
        employeeMap.set(digits, e);
        employeeMap.set(`${digits}@phone.hrmsystem.local`, e);
        if (digits.startsWith("855") && digits.length >= 11) {
          const local = `0${digits.slice(3)}`;
          employeeMap.set(local, e);
          employeeMap.set(`${local}@phone.hrmsystem.local`, e);
        } else if (digits.startsWith("0")) {
          const intl = `855${digits.slice(1)}`;
          employeeMap.set(intl, e);
          employeeMap.set(`${intl}@phone.hrmsystem.local`, e);
        }
      }
    }
  });
  return employeeMap;
}

export function buildCombinedAssignments(
  allAssignments: any[],
  authAccountsResult: AuthAccountsResult
): UserAssignment[] {
  const serverDeletedAssignments = (authAccountsResult.deleted_assignments || []) as any[];
  const orphanedAuthUserIds = new Set<string>((authAccountsResult.orphaned_auth_user_ids || []).filter(Boolean));

  // Prioritize server-returned assignments (from Express API via Prisma) because direct client
  // Supabase queries are subject to RLS restrictions which hide assignments.
  const sourceAssignments: any[] =
    Array.isArray(authAccountsResult.assignments) && authAccountsResult.assignments.length > 0
      ? authAccountsResult.assignments
      : allAssignments;

  const activeAssignments: UserAssignment[] = sourceAssignments
    .filter((u: any) => !u.deleted_at)
    .map((u: any) => ({
      ...u,
      id: Number(u.id),
      role_id: u.role_id != null ? Number(u.role_id) : null,
      app_roles: u.app_roles
        ? {
            ...u.app_roles,
            id: Number(u.app_roles.id),
          }
        : null,
    }));

  const deletedAssignments = [
    ...sourceAssignments.filter((u: any) => Boolean(u.deleted_at)),
    ...serverDeletedAssignments,
  ];

  const deletedEmails = new Set(deletedAssignments.map((u: any) => u.email?.toLowerCase().trim()).filter(Boolean));
  const deletedUserIds = new Set(deletedAssignments.map((u: any) => u.user_id).filter(Boolean));

  const isDeletedAccount = (email?: string | null, userId?: string | null): boolean => {
    if (userId && orphanedAuthUserIds.has(userId)) return true;
    if (userId && deletedUserIds.has(userId)) return true;
    if (!email) return false;
    const clean = email.toLowerCase().trim();
    if (deletedEmails.has(clean)) return true;
    if (isPhoneSyntheticEmail(clean)) {
      const rawPhone = syntheticEmailToPhone(clean);
      if (deletedEmails.has(rawPhone)) return true;
      const normalized = normalizePhone(rawPhone);
      if (deletedEmails.has(normalized)) return true;
    }
    return false;
  };

  const assignedEmails = new Set(activeAssignments.map((u) => u.email?.toLowerCase().trim()).filter(Boolean));
  const assignedUserIds = new Set(activeAssignments.map((u) => u.user_id).filter(Boolean));
  const authMap = new Map<string, any>((authAccountsResult.accounts || []).map((a: any) => [a.email?.toLowerCase().trim(), a]));

  activeAssignments.forEach((u) => {
    if (!u.user_id && u.email) {
      const matchedAuth = authMap.get(u.email.toLowerCase().trim());
      if (matchedAuth?.id) {
        u.user_id = matchedAuth.id;
      }
    }
  });

  const unassignedAuthAccounts: UserAssignment[] = (authAccountsResult.accounts || [])
    .filter((a) => {
      if (!a.email) return false;
      const emailLower = a.email.toLowerCase().trim();
      if (assignedEmails.has(emailLower)) return false;
      if (a.id && assignedUserIds.has(a.id)) return false;
      if (isDeletedAccount(emailLower, a.id)) return false;
      return true;
    })
    .map((a, idx) => ({
      id: -1000 - idx,
      user_id: a.id,
      email: a.email,
      display_name: a.display_name || null,
      role_id: null,
      created_at: a.created_at || new Date().toISOString(),
    }));

  return [...activeAssignments, ...unassignedAuthAccounts];
}
