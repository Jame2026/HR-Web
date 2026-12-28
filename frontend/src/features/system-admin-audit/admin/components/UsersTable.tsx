import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { AppRole, UserAssignment } from "../types";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { USER_ROW_GRID, UserRowItem } from "./UserRowItem";
import { getPageItems } from "../utils/pagination";
import { PhonePasswordModal } from "./PhonePasswordModal";

const PAGE_SIZES = [10, 25, 50, 100];
const PAGE_BUTTON =
  "inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm font-medium disabled:cursor-default disabled:opacity-40";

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
      <div className="flex flex-wrap items-center justify-between gap-3 pb-16">
        <label className="flex items-center gap-2 text-sm text-foreground">
          {$ui("Rows per page:")}
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="h-9 w-20 cursor-pointer rounded-lg border border-border bg-background px-3 text-sm"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
        <nav className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${PAGE_BUTTON} hover:bg-accent`} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label={$ui("Previous page")}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          {getPageItems(currentPage, totalPages).map((item) =>
            typeof item === "number" ? (
              <button
                key={item}
                type="button"
                onClick={() => setPage(item)}
                aria-label={$ui("Page {{value0}}", { value0: item })}
                aria-current={item === currentPage ? "page" : undefined}
                className={`${PAGE_BUTTON} ${item === currentPage ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                {item}
              </button>
            ) : (
              <span key={item} className="inline-flex size-9 items-center justify-center text-muted-foreground">…</span>
            ),
          )}
          <button type="button" className={`${PAGE_BUTTON} hover:bg-accent`} disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} aria-label={$ui("Next page")}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      </div>

      <PhonePasswordModal
        user={phoneModalUser}
        onClose={handleClosePhoneModal}
      />
    </>
  );
});
