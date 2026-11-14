import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { AppRole, UserAssignment } from "../types";
import { UserRowItem } from "./UserRowItem";
import { PhonePasswordModal } from "./PhonePasswordModal";

interface UsersTableProps {
  displayedUsers: UserAssignment[];
  assignableRoles: AppRole[];
  unconfirmedEmails: Set<string>;
  invitingUserId: number | null;
  isSuperAdmin: boolean;
  searchQuery: string;
  filterBranch: string;
  onUpdateUserRole: (user: UserAssignment, roleId: number | null) => void;
  onResendInvite: (user: UserAssignment) => void;
  onRemoveUser: (user: UserAssignment) => void;
}

export const UsersTable = memo(function UsersTable({
  displayedUsers,
  assignableRoles,
  unconfirmedEmails,
  invitingUserId,
  isSuperAdmin,
  searchQuery,
  filterBranch,
  onUpdateUserRole,
  onResendInvite,
  onRemoveUser,
}: UsersTableProps) {
  const $ui = useAppUiText();
  const [phoneModalUser, setPhoneModalUser] = useState<UserAssignment | null>(null);

  const handleOpenPhoneModal = useCallback((user: UserAssignment) => {
    setPhoneModalUser(user);
  }, []);

  const handleClosePhoneModal = useCallback(() => {
    setPhoneModalUser(null);
  }, []);

  if (displayedUsers.length === 0) {
    return (
      <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-2xs">
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground p-6 text-center">
          <i className="ri-team-line text-4xl mb-2 text-gray-300 dark:text-foreground" />
          <p className="text-sm font-semibold text-foreground">{$ui("No users found")}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {searchQuery || filterBranch !== "all"
              ? $ui("Try clearing your branch filter or search query.")
              : $ui("Click \"Add User\" to provision a new user account.")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-2xs">
        <div className="divide-y divide-gray-50 dark:divide-slate-800">
          {displayedUsers.map((user) => (
            <UserRowItem
              key={user.id}
              user={user}
              assignableRoles={assignableRoles}
              isUnconfirmed={unconfirmedEmails.has(user.email?.toLowerCase() ?? "")}
              isSuperAdmin={isSuperAdmin}
              invitingUserId={invitingUserId}
              onUpdateUserRole={onUpdateUserRole}
              onResendInvite={onResendInvite}
              onRemoveUser={onRemoveUser}
              onOpenPhoneModal={handleOpenPhoneModal}
            />
          ))}
        </div>
      </div>

      <PhonePasswordModal
        user={phoneModalUser}
        onClose={handleClosePhoneModal}
      />
    </>
  );
});
