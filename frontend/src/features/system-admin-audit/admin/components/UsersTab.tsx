import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { CircleAlert, Plus } from "lucide-react";
import type { AppRole, DirectoryEmployee, NewUserState, UserAssignment } from "../types";
import { AddUserForm } from "./AddUserForm";
import { UsersFilterBar } from "./UsersFilterBar";
import { UsersTable } from "./UsersTable";
import { useUsersTabFilter } from "../hooks/useUsersTabFilter";

interface BranchOption {
  id: string;
  name: string;
  is_site?: boolean;
  branch_id?: string;
}

interface UsersTabProps {
  users: UserAssignment[];
  roles: AppRole[];
  employees: DirectoryEmployee[];
  branches: BranchOption[];
  filterBranch: string;
  setFilterBranch: (branchId: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  unconfirmedEmails: Set<string>;
  invitingUserId: number | null;
  userLoadError: string | null;
  showAddUser: boolean;
  setShowAddUser: (show: boolean) => void;
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  selectedEmployeeEmail: string;
  setSelectedEmployeeEmail: (email: string) => void;
  savingUser: boolean;
  isSuperAdmin?: boolean;
  onSaveNewUser: () => void;
  onResendInvite: (user: UserAssignment) => void;
  onUpdateUserRole: (user: UserAssignment, roleId: number | null) => void;
  onRemoveUser: (user: UserAssignment) => void;
}

export const UsersTab = memo(function UsersTab({
  users = [],
  roles = [],
  employees = [],
  branches = [],
  filterBranch = "all",
  setFilterBranch,
  searchQuery = "",
  setSearchQuery,
  unconfirmedEmails = new Set(),
  invitingUserId,
  userLoadError,
  showAddUser,
  setShowAddUser,
  newUser,
  setNewUser,
  selectedEmployeeEmail,
  setSelectedEmployeeEmail,
  savingUser,
  isSuperAdmin = true,
  onSaveNewUser,
  onResendInvite,
  onUpdateUserRole,
  onRemoveUser,
}: UsersTabProps) {
  const $ui = useAppUiText();
  const assignableRoles = isSuperAdmin
    ? roles
    : (roles || []).filter((r) => !r?.is_admin && r?.name !== "Super Admin");

  const { displayedUsers, branchCounts, scopedTotal } = useUsersTabFilter(
    users,
    branches,
    filterBranch,
    searchQuery,
    isSuperAdmin
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-foreground">
          {displayedUsers.length} {displayedUsers.length === 1 ? $ui("User") : $ui("Users")}
          {isSuperAdmin && filterBranch !== "all" && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">{$ui("(filtered from")} {scopedTotal} {$ui("total)")}</span>
          )}
        </h2>
      </div>

      <UsersFilterBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filterBranch={filterBranch}
        setFilterBranch={setFilterBranch}
        isSuperAdmin={isSuperAdmin}
        branches={branches}
        branchCounts={branchCounts}
        scopedTotal={scopedTotal}
        actions={
          <button
            type="button"
            onClick={() => setShowAddUser(true)}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4 shrink-0" aria-hidden />{$ui("Add user")}
          </button>
        }
      />

      {userLoadError && (
        <div className="bg-red-50 dark:bg-rose-950/40 border border-red-100 dark:border-rose-900/50 rounded-lg p-4 flex gap-3 text-red-700 dark:text-rose-300">
          <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-semibold">{$ui("Could not fetch user accounts")}</p>
            <p className="text-xs mt-1 text-red-600 dark:text-rose-400">{userLoadError}</p>
          </div>
        </div>
      )}

      <AddUserForm
        isOpen={showAddUser}
        onClose={() => setShowAddUser(false)}
        newUser={newUser}
        setNewUser={setNewUser}
        selectedEmployeeEmail={selectedEmployeeEmail}
        setSelectedEmployeeEmail={setSelectedEmployeeEmail}
        employees={employees}
        branches={branches}
        filterBranch={filterBranch}
        roles={assignableRoles}
        savingUser={savingUser}
        onSaveUser={onSaveNewUser}
      />

      <UsersTable
        displayedUsers={displayedUsers}
        assignableRoles={assignableRoles}
        unconfirmedEmails={unconfirmedEmails}
        invitingUserId={invitingUserId}
        isSuperAdmin={isSuperAdmin}
        searchQuery={searchQuery}
        filterBranch={filterBranch}
        onUpdateUserRole={onUpdateUserRole}
        onResendInvite={onResendInvite}
        onRemoveUser={onRemoveUser}
      />
    </div>
  );
});
