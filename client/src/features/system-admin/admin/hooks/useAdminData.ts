import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useBranchScope } from "@/context/BranchContext";
import { listAuthAccounts } from "../api";
import { api } from "@/shared/lib/apiClient";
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

    const branchesPromise = api.get<any[]>("/reference/branches").catch(() => null);
    const locationsPromise = api.get<any[]>("/reference/work-locations").catch(() => null);
    const employeesPromise = api.get<any[]>("/employees/directory").catch(() => null);

    let empQuery = supabase
      .from("employees")
      .select(
        "id, email, phone, first_name, last_name, display_name, full_name, role, department, branch_id, default_work_location_id, branches(id, name)"
      )
      .is("deleted_at", null)
      .order("first_name");

    // Only restrict employee query to effectiveBranch if the caller is a branch admin, NOT super admin
    if (!isSuperAdmin && effectiveBranch) {
      empQuery = empQuery.eq("branch_id", effectiveBranch);
    }

    const [
      rolesRes,
      usersRes,
      employeesRes,
      resetRequestsRes,
      authAccountsResult,
      branchesRes,
      locationsRes,
      apiBranches,
      apiLocations,
      apiEmployees,
    ] = await Promise.all([
      supabase.from("app_roles").select("*").order("id"),
      supabase
        .from("user_role_assignments")
        .select("*, app_roles(id, name, color, is_admin, branch_id, work_location_id)")
        .order("created_at", { ascending: false }),
      empQuery,
      supabase
        .from("password_reset_requests")
        .select("id, email, status, requested_at, acted_at")
        .is("deleted_at", null)
        .order("requested_at", { ascending: false })
        .limit(50),
      authAccountsPromise,
      supabase.from("branches").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("work_locations").select("id, name, branch_id").is("deleted_at", null),
      branchesPromise,
      locationsPromise,
      employeesPromise,
    ]);

    const branchesList: any[] =
      Array.isArray(apiBranches) && apiBranches.length > 0
        ? apiBranches
        : ((branchesRes.data || []) as any[]);

    const rawLocations: any[] =
      Array.isArray(apiLocations) && apiLocations.length > 0
        ? apiLocations
        : ((locationsRes.data || []) as any[]);
    const locationsMap = new Map(rawLocations.map((loc) => [loc.id, loc]));

    setBranches(buildCombinedBranches(branchesList, rawLocations));

    const rawRoles: AppRole[] =
      Array.isArray(authAccountsResult.roles) && authAccountsResult.roles.length > 0
        ? (authAccountsResult.roles as AppRole[])
        : ((rolesRes.data || []) as AppRole[]);

    const enrichedRoles = buildEnrichedRoles(rawRoles, branchesList, locationsMap);
    const visibleRoles = filterVisibleRoles(enrichedRoles, isSuperAdmin, effectiveBranch);

    const rawEmpList: any[] =
      Array.isArray(apiEmployees) && apiEmployees.length > 0
        ? apiEmployees
        : ((employeesRes.data || []) as any[]);
    const employeeMap = buildEmployeeLookupMap(rawEmpList);

    const sourceAssignments: any[] =
      Array.isArray(authAccountsResult.assignments) && authAccountsResult.assignments.length > 0
        ? authAccountsResult.assignments
        : ((usersRes.data || []) as any[]);

    const combinedAssignments = buildCombinedAssignments(sourceAssignments, authAccountsResult);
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

    const branchEmployeeEmails = buildBranchEmployeeEmails(rawEmpList, user?.email);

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
    const actionableEmployees = rawEmpList.filter((e: any) => Boolean(e.email || e.phone));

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
