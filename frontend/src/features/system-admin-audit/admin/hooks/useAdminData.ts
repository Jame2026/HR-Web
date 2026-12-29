import { useCallback } from "react";
import { useSnapshotResource } from "@/shared/hooks/useSnapshotResource";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { listAuthAccounts } from "../api";
import {
  buildCombinedBranches,
  buildEnrichedAssignments,
  buildEnrichedEmployees,
  buildBranchEmployeeEmails,
} from "./adminDataHelpers";
import {
  buildEnrichedRoles,
  filterVisibleRoles,
  buildEmployeeLookupMap,
  buildCombinedAssignments,
} from "./adminDataProcessors";
import type { AppRole, DirectoryEmployee, PasswordResetRequest, UserAssignment, AuthAccountsResult } from "../types";

interface AdminData {
  roles: AppRole[];
  users: UserAssignment[];
  branches: { id: string; name: string; is_site?: boolean; branch_id?: string }[];
  passwordResetRequests: PasswordResetRequest[];
  employees: DirectoryEmployee[];
  unconfirmedEmails: Set<string>;
  userLoadError: string | null;
}

const EMPTY: AdminData = {
  roles: [],
  users: [],
  branches: [],
  passwordResetRequests: [],
  employees: [],
  unconfirmedEmails: new Set(),
  userLoadError: null,
};

export function useAdminData() {
  const { user } = useAuth();
  const { isSuperAdmin, userBranchId, targetBranch } = useBranchScope();
  const effectiveBranch = targetBranch || userBranchId || null;

  const fetcher = useCallback(async () => {
    let complete = true;
    let userLoadError: string | null = null;
    // A 403 is a stable answer for this caller, not a failed refresh.
    const failed = (err: any) => {
      if (err?.status !== 403) complete = false;
    };
    const list = (endpoint: string) =>
      api.get<any[]>(endpoint).then(
        (data) => ({ data }),
        (err) => {
          failed(err);
          return { data: null };
        }
      );

    const authAccountsPromise: Promise<AuthAccountsResult> = listAuthAccounts().catch((err) => {
      failed(err);
      userLoadError = err instanceof Error ? err.message : "Failed to load auth accounts";
      return { accounts: [], assignments: null, deleted_assignments: null };
    });

    // Branch admins see their branch; the server also limits what each caller can see.
    const branchParam = !isSuperAdmin && effectiveBranch ? `?branchId=${encodeURIComponent(effectiveBranch)}` : "";
    const empQuery = list(`/employees/directory${branchParam}`);

    const [rolesRes, usersRes, employeesRes, resetRequestsRes, authAccountsResult, branchesRes, locationsRes] =
      await Promise.all([
        list("/auth/admin/app-roles"),
        list("/auth/admin/assignments"),
        empQuery,
        list("/auth/admin/password-reset-requests"),
        authAccountsPromise,
        list("/reference/branches"),
        list("/reference/work-locations"),
      ]);

    const locationsMap = new Map(((locationsRes.data || []) as any[]).map((loc) => [loc.id, loc]));
    const branchesList = (branchesRes.data || []) as any[];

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

    const data: AdminData = {
      roles: visibleRoles,
      users: filteredUsers,
      branches: buildCombinedBranches(branchesList, locationsRes.data || []),
      passwordResetRequests: filteredResets,
      employees: buildEnrichedEmployees(actionableEmployees, locationsMap, branchesList),
      unconfirmedEmails: unconfirmed,
      userLoadError,
    };
    return { data, complete };
  }, [isSuperAdmin, effectiveBranch, user?.email]);

  const { data, loading, reload, setData } = useSnapshotResource<AdminData>({
    name: "admin",
    scope: `${isSuperAdmin}:${effectiveBranch}`,
    fetcher,
  });

  const setUsers = useCallback(
    (update: React.SetStateAction<UserAssignment[]>) =>
      setData((current) => ({
        ...current,
        users: typeof update === "function" ? update(current.users) : update,
      })),
    [setData]
  );

  return { ...(data ?? EMPTY), setUsers, loading, loadData: reload };
}
