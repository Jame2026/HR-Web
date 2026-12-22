import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import type { UserRole, UsePermissionsReturn, RoleCategoryKey } from "./permissions/types";
import { isBootstrapAdminEmail, bootstrapAdminRole } from "./permissions/bootstrapUtils";
import { toUserRole } from "./permissions/roleUtils";
import { getCurrentUserEmployee, invalidateCurrentUserEmployeeCache } from "@/services/currentUserEmployee";
import { api } from "@/shared/lib/apiClient";

export type { UserRole, UsePermissionsReturn, RoleCategoryKey };
export { isBootstrapAdminEmail };

export function getRoleCategory(role: UserRole | null, userEmail?: string | null): RoleCategoryKey {
  if (isBootstrapAdminEmail(userEmail) || role?.is_admin || role?.name === "Super Admin") {
    return "super_admin";
  }
  const name = (role?.name || "").trim().toLowerCase();
  const configuredCategory = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (
    configuredCategory === "admin" &&
    !role?.is_admin &&
    /\b(line\s*manager|supervisor|hod)\b|\bhead\s+of\b/i.test(name)
  ) {
    return "line_manager";
  }
  if (
    configuredCategory === "super_admin" ||
    configuredCategory === "admin" ||
    configuredCategory === "chairperson" ||
    configuredCategory === "line_manager" ||
    configuredCategory === "employee"
  ) {
    return configuredCategory;
  }
  if (/chair/i.test(name)) return "chairperson";
  if (/line\s*manager|supervisor|head\s*of|\bhod\b/i.test(name)) return "line_manager";
  if (/employee|staff/i.test(name) && !/admin|manager/i.test(name)) return "employee";
  return "admin";
}

let cachedRole: UserRole | null = null;
let cachedUid: string | null = null;
let hasResolvedRole = false;
let roleLookupFailed = false;
type RoleLookup = { role: UserRole | null; failed: boolean };
let pendingRoleRequest: { userId: string; result: Promise<RoleLookup> } | null = null;

type RoleListener = (lookup: RoleLookup) => void;
const listeners = new Set<RoleListener>();

let activeRolePollUid: string | null = null;
let rolePollTimer: ReturnType<typeof setInterval> | null = null;

async function fetchUserRole(currentUser: { id: string; email?: string | null }, force = false): Promise<RoleLookup> {
  if (!force && cachedUid === currentUser.id && hasResolvedRole) {
    return { role: cachedRole, failed: roleLookupFailed };
  }
  if (pendingRoleRequest?.userId === currentUser.id) {
    return pendingRoleRequest.result;
  }

  const lookup = async (): Promise<RoleLookup> => {
    try {
      // 1. Bootstrap Super Admin full bypass
      if (isBootstrapAdminEmail(currentUser.email)) {
        return { role: bootstrapAdminRole(), failed: false };
      }

      // 2. Parallelize Employee Status Check & Role Assignment queries
      const empPromise = getCurrentUserEmployee(currentUser.email);

      const [empCheck, assignment] = await Promise.all([
        empPromise,
        api.get<unknown>("/reference/my-role"),
      ]);

      if (assignment !== null && (typeof assignment !== "object" || !("app_roles" in assignment))) {
        throw new Error("Invalid role lookup response");
      }

      const isEmpInactive = Boolean(empCheck && (empCheck.status === "inactive" || empCheck.status === "terminated"));
      const branchInfo = (empCheck as any)?.branches;
      const isBranchInvalid = Boolean(
        empCheck?.branch_id &&
        branchInfo &&
        (Boolean(branchInfo.deleted_at) || branchInfo.status === "inactive")
      );

      if (isEmpInactive || isBranchInvalid) {
        return { role: null, failed: false };
      }

      // Load user role assignment
      return { role: toUserRole(assignment), failed: false };
    } catch (err) {
      console.error("Failed to resolve user permissions:", err);
      if (cachedUid === currentUser.id && hasResolvedRole) {
        return { role: cachedRole, failed: true };
      }
      return { role: null, failed: true };
    }
  };
  const result = lookup().then(value => {
    if (pendingRoleRequest?.result === result) {
      cachedRole = value.role;
      cachedUid = currentUser.id;
      hasResolvedRole = true;
      roleLookupFailed = value.failed;
      pendingRoleRequest = null;
    }
    return value;
  });
  pendingRoleRequest = { userId: currentUser.id, result };

  return result;
}

function notifyListeners(lookup: RoleLookup) {
  listeners.forEach((fn) => {
    try {
      fn(lookup);
    } catch {
      // ignore listener errors
    }
  });
}

function ensureRolePolling(currentUser: { id: string; email?: string | null }) {
  if (activeRolePollUid === currentUser.id && rolePollTimer) return;
  if (rolePollTimer) clearInterval(rolePollTimer);
  activeRolePollUid = currentUser.id;
  rolePollTimer = setInterval(async () => {
    const refreshed = await fetchUserRole(currentUser, true);
    if (activeRolePollUid === currentUser.id) notifyListeners(refreshed);
  }, 30_000);
}

function stopRolePolling() {
  if (rolePollTimer) clearInterval(rolePollTimer);
  rolePollTimer = null;
  activeRolePollUid = null;
}

export function usePermissions(): UsePermissionsReturn {
  const { user, loading: authLoading } = useAuth();
  const [role, setRole] = useState<UserRole | null>(() => {
    return user && cachedUid === user.id ? cachedRole : null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return !(user && cachedUid === user.id && hasResolvedRole);
  });
  const [lookupFailed, setLookupFailed] = useState(() => Boolean(user && cachedUid === user.id && roleLookupFailed));

  useEffect(() => {
    const onRoleChange: RoleListener = (lookup) => {
      setRole(lookup.role);
      setLookupFailed(lookup.failed);
      setLoading(false);
    };
    listeners.add(onRoleChange);
    return () => {
      listeners.delete(onRoleChange);
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setRole(null);
      setLookupFailed(false);
      setLoading(false);
      cachedRole = null;
      cachedUid = null;
      hasResolvedRole = false;
      roleLookupFailed = false;
      pendingRoleRequest = null;
      stopRolePolling();
      return;
    }

    if (cachedUid === user.id && hasResolvedRole) {
      setRole(cachedRole);
      setLookupFailed(roleLookupFailed);
      setLoading(false);
      ensureRolePolling(user);
      return;
    }

    setLoading(true);
    let cancelled = false;
    fetchUserRole(user).then((lookup) => {
      if (!cancelled) {
        setRole(lookup.role);
        setLookupFailed(lookup.failed);
        setLoading(false);
        ensureRolePolling(user);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const roleCategory = useMemo(() => getRoleCategory(role, user?.email), [role, user?.email]);
  const isSuperAdmin = !loading && roleCategory === "super_admin";
  const isChairperson = !loading && roleCategory === "chairperson";
  const isLineManager = !loading && roleCategory === "line_manager";
  const isEmployee = !loading && roleCategory === "employee";
  const isAdmin = !loading && (isSuperAdmin || roleCategory === "admin");
  const isBranchAdmin = !loading && isAdmin && !isSuperAdmin;

  // canEdit: Super Admin and Admin can edit. Chairwoman/Chairman (all function except edit), Line Manager (except edit), Employee cannot edit.
  const canEdit = !loading && (isSuperAdmin || (isAdmin && !isChairperson && !isLineManager && !isEmployee));
  const isReadOnly = !loading && isChairperson;

  // canViewSalary: Super Admin and Chairwoman/Chairman can view. Admin (all function except salary), Line Manager (except salary), Employee cannot view salary.
  const canViewSalary = !loading && (isSuperAdmin || isChairperson);

  const can = useCallback(
    (module: string): boolean => {
      if (loading || !role) return false;
      const cat = getRoleCategory(role, user?.email);

      // Super Admin: all function of system unrestricted
      if (cat === "super_admin") return true;

      if (module === "assets" && cat === "employee") return true;

      // Device/terminal administration is not available to Line Managers,
      // even if a legacy role record still contains the old module key.
      if ((module === "terminal" || module.startsWith("terminal-")) && cat === "line_manager") return false;

      // If the role has an explicit allowed_modules array from database, respect it 100%
      if (Array.isArray(role.allowed_modules)) {
        const allowed = role.allowed_modules;
        if (module === "home") return allowed.includes("dashboard") || allowed.includes("home");
        if (module === "dashboard") return allowed.includes("dashboard") || allowed.includes("home");
        if (module === "assets") return allowed.includes("it-management") || allowed.includes("assets");
        if (module === "terminal") {
          return allowed.includes("terminal") || allowed.some((m) => m.startsWith("terminal-"));
        }
        if (module.startsWith("terminal-")) {
          return allowed.includes(module) || allowed.includes("terminal");
        }
        if (module === "missions") return allowed.includes("missions");
        if (module === "working-outside") return allowed.includes("working-outside");
        // Security guardrail: Normal employees can never access system audit logs
        if (module === "audit-log" && (cat === "employee" || isEmployee)) return false;
        return allowed.includes(module) || allowed.some((entry) => entry.startsWith(`${module}:`));
      }

      // Fallback only when allowed_modules is not defined
      if (cat === "admin") {
        if (module === "payroll" || module === "payroll-approval") return false;
        return true;
      }

      if (cat === "chairperson") {
        return true;
      }

      if (cat === "line_manager") {
        if (module === "payroll" || module === "payroll-approval" || module === "admin" || module === "settings" || module === "branches") return false;
        return true;
      }

      if (cat === "employee") {
        return module === "self-service" || module === "notifications" || module === "missions";
      }

      return false;
    },
    [loading, role, user?.email, isEmployee]
  );

  return {
    role,
    loading,
    lookupFailed,
    can,
    isAdmin,
    isSuperAdmin,
    isBranchAdmin,
    isChairperson,
    isLineManager,
    isEmployee,
    canEdit,
    isReadOnly,
    canViewSalary,
    roleCategory,
  };
}

export function invalidatePermissionsCache() {
  cachedRole = null;
  cachedUid = null;
  hasResolvedRole = false;
  roleLookupFailed = false;
  pendingRoleRequest = null;
  invalidateCurrentUserEmployeeCache();
  stopRolePolling();
}
