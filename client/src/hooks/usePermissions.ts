import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import type { UserRole, UsePermissionsReturn, RoleCategoryKey } from "./permissions/types";
import { isBootstrapAdminEmail, bootstrapAdminRole } from "./permissions/bootstrapUtils";
import { fetchRoleFromFunction, toUserRole } from "./permissions/roleUtils";
import { applyUserEmployeeFilter } from "@/lib/phoneUtils";
import { getCurrentUserEmployee, invalidateCurrentUserEmployeeCache } from "@/services/currentUserEmployee";

export type { UserRole, UsePermissionsReturn, RoleCategoryKey };
export { isBootstrapAdminEmail };

export function getRoleCategory(role: UserRole | null, userEmail?: string | null): RoleCategoryKey {
  if (isBootstrapAdminEmail(userEmail) || role?.is_admin || role?.name === "Super Admin") {
    return "super_admin";
  }
  const configuredCategory = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (
    configuredCategory === "super_admin" ||
    configuredCategory === "admin" ||
    configuredCategory === "chairperson" ||
    configuredCategory === "line_manager" ||
    configuredCategory === "employee"
  ) {
    return configuredCategory;
  }
  const name = (role?.name || "").trim().toLowerCase();
  if (/chair/i.test(name)) return "chairperson";
  if (/line\s*manager|supervisor/i.test(name)) return "line_manager";
  if (/employee|staff/i.test(name) && !/admin|manager/i.test(name)) return "employee";
  return "admin";
}

let cachedRole: UserRole | null = null;
let cachedUid: string | null = null;
let hasResolvedRole = false;
let pendingRolePromise: Promise<UserRole | null> | null = null;
const linkedUsers = new Set<string>();

type RoleListener = (role: UserRole | null) => void;
const listeners = new Set<RoleListener>();

let activeChannel: any = null;
let activeChannelUid: string | null = null;
let refreshTimer: any = null;

async function fetchUserRole(currentUser: { id: string; email?: string | null }): Promise<UserRole | null> {
  if (cachedUid === currentUser.id && hasResolvedRole) {
    return cachedRole;
  }
  if (pendingRolePromise) {
    return pendingRolePromise;
  }

  pendingRolePromise = (async () => {
    try {
      // 1. Bootstrap Super Admin full bypass
      if (isBootstrapAdminEmail(currentUser.email)) {
        const fallbackRole = bootstrapAdminRole();
        cachedRole = fallbackRole;
        cachedUid = currentUser.id;
        hasResolvedRole = true;
        return fallbackRole;
      }

      // Non-blocking role linking in background - once per user session
      if (currentUser.id && !linkedUsers.has(currentUser.id)) {
        linkedUsers.add(currentUser.id);
        void Promise.resolve(supabase.rpc("link_my_role_assignment")).catch(() => {
          linkedUsers.delete(currentUser.id);
        });
      }

      const cleanEmail = currentUser.email?.trim().toLowerCase() || "";

      // 2. Parallelize Employee Status Check & Role Assignment queries
      const empPromise = getCurrentUserEmployee(currentUser.email);

      const uraPromise = supabase
        .from("user_role_assignments")
        .select("*, app_roles(*)")
        .or(`user_id.eq.${currentUser.id},email.ilike.${cleanEmail}`)
        .is("deleted_at", null)
        .order("user_id", { nullsFirst: false })
        .limit(1);

      const [empCheck, { data: uraData, error: uraError }] = await Promise.all([
        empPromise,
        uraPromise,
      ]);

      const isEmpInactive = Boolean(empCheck && (empCheck.status === "inactive" || empCheck.status === "terminated"));
      const branchInfo = (empCheck as any)?.branches;
      const isBranchInvalid = Boolean(
        empCheck?.branch_id &&
        branchInfo &&
        (Boolean(branchInfo.deleted_at) || branchInfo.status === "inactive")
      );

      if (isEmpInactive || isBranchInvalid) {
        cachedRole = null;
        cachedUid = currentUser.id;
        hasResolvedRole = true;
        return null;
      }

      // Load user role assignment
      const row = !uraError && uraData && uraData.length > 0 ? uraData[0] : null;
      const assignment = row?.app_roles ? row : await fetchRoleFromFunction();
      const userRole = toUserRole(assignment);

      cachedRole = userRole || null;
      cachedUid = currentUser.id;
      hasResolvedRole = true;
      return cachedRole;
    } catch (err) {
      console.error("Failed to resolve user permissions:", err);
      cachedRole = null;
      cachedUid = currentUser.id;
      hasResolvedRole = true;
      return null;
    } finally {
      pendingRolePromise = null;
    }
  })();

  return pendingRolePromise;
}

function notifyListeners(role: UserRole | null) {
  listeners.forEach((fn) => {
    try {
      fn(role);
    } catch {
      // ignore listener errors
    }
  });
}

function ensureSharedRealtimeChannel(currentUser: { id: string; email?: string | null }) {
  if (activeChannelUid === currentUser.id && activeChannel) return;

  if (activeChannel) {
    try {
      supabase.removeChannel(activeChannel);
    } catch {
      // ignore removeChannel errors
    }
    activeChannel = null;
    activeChannelUid = null;
  }

  activeChannelUid = currentUser.id;

  const triggerDebouncedRefresh = () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      cachedRole = null;
      cachedUid = null;
      hasResolvedRole = false;
      const refreshed = await fetchUserRole(currentUser);
      notifyListeners(refreshed);
    }, 250);
  };

  activeChannel = supabase
    .channel(`my-role-${currentUser.id}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "user_role_assignments" },
      (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string; email?: string } | null;
        const mine =
          row?.user_id === currentUser.id ||
          (!!row?.email && row.email.toLowerCase() === (currentUser.email?.toLowerCase() || ""));
        if (mine) triggerDebouncedRefresh();
      }
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "employees" },
      (payload) => {
        const row = (payload.new ?? payload.old) as { email?: string } | null;
        if (row?.email && row.email.toLowerCase() === (currentUser.email?.toLowerCase() || "")) {
          triggerDebouncedRefresh();
        }
      }
    )
    .subscribe();
}

export function usePermissions(): UsePermissionsReturn {
  const { user, loading: authLoading } = useAuth();
  const [role, setRole] = useState<UserRole | null>(() => {
    return user && cachedUid === user.id ? cachedRole : null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return !(user && cachedUid === user.id && hasResolvedRole);
  });

  useEffect(() => {
    const onRoleChange: RoleListener = (updatedRole) => {
      setRole(updatedRole);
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
      setLoading(false);
      cachedRole = null;
      cachedUid = null;
      hasResolvedRole = false;
      return;
    }

    if (cachedUid === user.id && hasResolvedRole) {
      setRole(cachedRole);
      setLoading(false);
      ensureSharedRealtimeChannel(user);
      return;
    }

    setLoading(true);
    let cancelled = false;
    fetchUserRole(user).then((resolvedRole) => {
      if (!cancelled) {
        setRole(resolvedRole);
        setLoading(false);
      }
      ensureSharedRealtimeChannel(user);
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

      // Device/terminal administration is not available to Line Managers,
      // even if a legacy role record still contains the old module key.
      if (module === "terminal" && cat === "line_manager") return false;

      // If the role has an explicit allowed_modules array from database, respect it 100%
      if (Array.isArray(role.allowed_modules)) {
        const allowed = role.allowed_modules;
        if (module === "home") return allowed.includes("dashboard") || allowed.includes("home");
        if (module === "dashboard") return allowed.includes("dashboard") || allowed.includes("home");
        if (module === "assets") return allowed.includes("it-management") || allowed.includes("assets");
        if (module === "terminal") return allowed.includes("terminal") || allowed.includes("attendance") || allowed.includes("branches") || isAdmin;
        if (module === "missions") return allowed.includes("missions");
        if (module === "working-outside") return allowed.includes("working-outside");
        if (module === "tasks") return allowed.includes("tasks");
        // Security guardrail: Normal employees can never access system audit logs
        if (module === "audit-log" && (cat === "employee" || isEmployee)) return false;
        return allowed.includes(module);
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
        return module === "self-service" || module === "notifications" || module === "missions" || module === "tasks";
      }

      return false;
    },
    [loading, role, user?.email, isEmployee]
  );

  return {
    role,
    loading,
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
  pendingRolePromise = null;
  linkedUsers.clear();
  invalidateCurrentUserEmployeeCache();
  if (activeChannel) {
    try {
      supabase.removeChannel(activeChannel);
    } catch {
      // ignore removeChannel errors
    }
    activeChannel = null;
    activeChannelUid = null;
  }
}
