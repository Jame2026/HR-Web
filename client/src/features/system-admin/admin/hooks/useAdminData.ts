import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { asResult } from "@/features/workforce/onboarding/services/lookups";
import { useAuth } from "@/context/AuthContext";
import { useBranchScope } from "@/context/BranchContext";
import { listAuthAccounts } from "../api";
<<<<<<< HEAD
import {
  buildCombinedBranches,
  buildEnrichedAssignments,
  buildEnrichedEmployees,
  buildBranchEmployeeEmails,
} from "./adminDataHelpers";
import {
=======
import { buildEnrichedAssignments, buildEnrichedEmployees, buildCombinedBranches, buildBranchEmployeeEmails } from "./adminDataHelpers";
import {
>>>>>>> c1e7d4fb (fix code)
  buildEnrichedRoles,
  filterVisibleRoles,
  buildEmployeeLookupMap,
  buildCombinedAssignments,
} from "./adminDataProcessors";
import type { AppRole, DirectoryEmployee, PasswordResetRequest, UserAssignment, AuthAccountsResult } from "../types";

export function useAdminData() {
  const { user } = useAuth();
  const { isSuperAdmin, userBranchId, targetBranch } = useBranchScope();

  const [roles, setRoles] = useState<AppRole[]>([]);
  const [users, setUsers] = useState<UserAssignment[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string; is_site?: boolean; branch_id?: string }[]>([]);
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>([]);
  const [employees, setEmployees] = useState<DirectoryEmployee[]>([]);
  const [unconfirmedEmails, setUnconfirmedEmails] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [userLoadError, setUserLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setUserLoadError(null);

    const effectiveBranch = targetBranch || userBranchId || null;

    const authAccountsPromise: Promise<AuthAccountsResult> = listAuthAccounts().catch((err) => {
      const msg = err instanceof Error ? err.message : "Failed to load auth accounts";
      setUserLoadError(msg);
      return { accounts: [], assignments: null, deleted_assignments: null };
    });

    // Branch admins see their branch; the server also limits what each caller can see.
    const branchParam = !isSuperAdmin && effectiveBranch ? `?branchId=${encodeURIComponent(effectiveBranch)}` : "";
    const empQuery = asResult(api.get<any[]>(`/employees/directory${branchParam}`));

    const [rolesRes, usersRes, employeesRes, resetRequestsRes, authAccountsResult, branchesRes, locationsRes] =
      await Promise.all([
        asResult(api.get<any[]>("/auth/admin/app-roles")),
        asResult(api.get<any[]>("/auth/admin/assignments")),
        empQuery,
        asResult(api.get<any[]>("/auth/admin/password-reset-requests")),
        authAccountsPromise,
        asResult(api.get<any[]>("/reference/branches")),
        asResult(api.get<any[]>("/reference/work-locations")),
      ]);

    const locationsMap = new Map(((locationsRes.data || []) as any[]).map((loc) => [loc.id, loc]));
    const branchesList = (branchesRes.data || []) as any[];

    setBranches(buildCombinedBranches(branchesList, locationsRes.data || []));

    const enrichedRoles = buildEnrichedRoles(rolesRes.data || [], branchesList, locationsMap);
    const visibleRoles = filterVisibleRoles(enrichedRoles, isSuperAdmin, effectiveBranch);

    const employeeMap = buildEmployeeLookupMap(employeesRes.data || []);
    const combinedAssignments = buildCombinedAssignments(usersRes.data || [], authAccountsResult);
    const enrichedAssignments = buildEnrichedAssignments(
      combinedAssignments,
      employeeMap,
      locationsMap,
      branchesList
    );

    const unconfirmed = new Set<string>(
      (authAccountsResult.accounts || [])
        .filter((a) => a.email && (!a.email_confirmed_at || !a.confirmed_at || a.invite_pending))
        .map((a) => a.email!.toLowerCase())
    );

    const branchEmployeeEmails = buildBranchEmployeeEmails(employeesRes.data || [], user?.email);

    const filteredUsers =
      !isSuperAdmin && effectiveBranch
        ? enrichedAssignments.filter(
            (u) =>
              u.branch_id === effectiveBranch || (u.email && branchEmployeeEmails.has(u.email.toLowerCase()))
          )
        : enrichedAssignments;

    const allResets = (resetRequestsRes.data || []) as PasswordResetRequest[];
    const filteredResets =
      !isSuperAdmin && effectiveBranch
        ? allResets.filter((r) => r.email && branchEmployeeEmails.has(r.email.toLowerCase()))
        : allResets;

    // Filter employees for autofill to those with contact info (email or phone)
    const actionableEmployees = (employeesRes.data || []).filter((e: any) => Boolean(e.email || e.phone));

    setRoles(visibleRoles);
    setUsers(filteredUsers);
    setUnconfirmedEmails(unconfirmed);
    setEmployees(buildEnrichedEmployees(actionableEmployees, locationsMap, branchesList));
    setPasswordResetRequests(filteredResets);
    setLoading(false);
  }, [isSuperAdmin, userBranchId, targetBranch, user?.email]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    roles,
    users,
    setUsers,
    branches,
    passwordResetRequests,
    employees,
    unconfirmedEmails,
    loading,
    userLoadError,
    loadData,
  };
}
