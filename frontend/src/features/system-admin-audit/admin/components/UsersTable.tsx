import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { AppRole, UserAssignment } from "../types";
import { Users } from "lucide-react";
import { USER_ROW_GRID, UserRowItem } from "./UserRowItem";
import { PAGE_SIZES } from "../utils/pagination";
import { TablePagination } from "./TablePagination";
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

  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);
  const resetKey = `${searchQuery}|${filterBranch}|${pageSize}`;
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  const totalPages = Math.max(1, Math.ceil(displayedUsers.length / pageSize));
  const currentPage = resetKey === lastResetKey ? Math.min(page, totalPages) : 1;

  // Adjust state during render (no effect) on filter changes and when rows are removed.
  if (resetKey !== lastResetKey) setLastResetKey(resetKey);
  if (page !== currentPage) setPage(currentPage);

  const pageUsers = displayedUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (displayedUsers.length === 0) {
    return (
      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground p-6 text-center">
          <Users className="mb-2 size-9 text-muted-foreground" aria-hidden />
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
      <div role="table" className="overflow-hidden rounded-lg border border-border bg-background">
        <div
          role="row"
          className={`hidden gap-x-4 border-b border-border bg-slate-100 px-4 py-3 text-xs font-semibold text-foreground dark:bg-base-200 lg:grid ${USER_ROW_GRID}`}
        >
          <span role="columnheader">{$ui("User")}</span>
          <span role="columnheader">{$ui("Business unit")}</span>
          <span role="columnheader">{$ui("Role")}</span>
          <span role="columnheader">{$ui("Status")}</span>
          <span role="columnheader" className="sr-only">{$ui("Actions")}</span>
        </div>
        <div role="rowgroup" className="divide-y divide-border">
          {pageUsers.map((user) => (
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

      {/* Bottom space keeps the floating scroll-to-top button off the page numbers. */}
      <div className="pb-16">
        <TablePagination
          page={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          onPage={setPage}
          onPageSize={setPageSize}
        />
      </div>

      <PhonePasswordModal
        user={phoneModalUser}
        onClose={handleClosePhoneModal}
      />
    </>
  );
});
