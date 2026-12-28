import { useAdmin } from "./hooks/useAdmin";
import { AdminHeader } from "./components/AdminHeader";
import { AdminNavTabs } from "./components/AdminNavTabs";
import { RolesTab } from "./components/RolesTab";
import { UsersTab } from "./components/UsersTab";
import { PasswordResetsTab } from "./components/PasswordResetsTab";
import { RoleFormModal } from "./components/RoleFormModal";
import { TelegramInviteModal } from "@/components/modals/TelegramInviteModal";
import { FloatingAlert } from "@/components/alerts";

// Page-scoped look: Inter (with the app's Khmer fallbacks) and, in light mode only, a blue/slate palette.
const PAGE_THEME = [
  "font-sans [--app-font-sans:Inter,'Hanuman','Noto_Sans_Khmer',sans-serif]",
  "[--app-font-khmer:Inter,'Hanuman','Noto_Sans_Khmer',sans-serif]",
  "[html:not(.dark)_&]:[--primary:221_83%_53%] [html:not(.dark)_&]:[--foreground:222_47%_11%]",
].join(" ");

export default function AdminPortal() {
  const admin = useAdmin();
  // Once roles have loaded, the matrix stays mounted through tab switches and reloads,
  // so unsaved permission changes and the selected module are not lost.
  const keepRolesTab = admin.data.roles.length > 0;

  return (
    <div className={`min-h-screen bg-slate-50 p-3 dark:bg-slate-950 sm:p-4 lg:p-5 ${PAGE_THEME}`}>
      {/* Toast Notification */}
      {admin.toast && <FloatingAlert variant={admin.toast.type === "ok" ? "success" : "error"} message={admin.toast.msg} />}

      {/* Header */}
      <AdminHeader
        isSuperAdmin={admin.isSuperAdmin}
        userBranchName={admin.userBranchName}
      />

      {/* Tabs */}
      <AdminNavTabs
        activeTab={admin.activeTab}
        setActiveTab={admin.setActiveTab}
        pendingResetCount={admin.resets.pendingResetCount}
      />

      {keepRolesTab && (
        <div hidden={admin.activeTab !== "roles"}>
            <RolesTab
              roles={admin.data.roles}
              users={admin.data.users}
              branches={admin.data.branches}
              filterBranch={admin.filterBranch}
              setFilterBranch={admin.setFilterBranch}
              userBranchId={admin.userBranchId}
              userBranchName={admin.userBranchName}
              isSuperAdmin={admin.isSuperAdmin}
              onOpenNewRole={admin.roles.openNewRole}
              onOpenEditRole={admin.roles.openEditRole}
              onCloneRole={admin.roles.cloneRoleToBU}
              onDeleteRole={admin.roles.deleteRole}
              onNavigateToUsers={(roleName) => {
                admin.setActiveTab("users");
                if (roleName) admin.setSearchQuery(roleName);
              }}
              showToast={admin.showToast}
              onRefresh={admin.data.loadData}
            />
        </div>
      )}

      {/* Stays mounted while reloading, so its filters are kept. */}
      {admin.activeTab === "password-resets" && (
        <PasswordResetsTab
          passwordResetRequests={admin.data.passwordResetRequests}
          loading={admin.data.loading}
          actingResetId={admin.resets.actingResetId}
          onRefresh={admin.data.loadData}
          onDeleteRequest={admin.resets.deleteResetRequest}
          onPasswordResetAction={admin.resets.handlePasswordResetAction}
        />
      )}

      {admin.data.loading && admin.activeTab !== "password-resets" && !(keepRolesTab && admin.activeTab === "roles") && (
        <div className="grid animate-pulse gap-4 md:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)]" aria-busy="true">
          <div className="h-96 rounded-[12px] border border-border bg-muted" />
          <div className="h-96 rounded-[12px] border border-border bg-muted" />
        </div>
      )}

      {!admin.data.loading && (
        <>
          {admin.activeTab === "users" && (
            <UsersTab
              users={admin.data.users}
              roles={admin.data.roles}
              employees={admin.data.employees}
              branches={admin.data.branches}
              filterBranch={admin.filterBranch}
              setFilterBranch={admin.setFilterBranch}
              searchQuery={admin.searchQuery}
              setSearchQuery={admin.setSearchQuery}
              unconfirmedEmails={admin.data.unconfirmedEmails}
              invitingUserId={admin.users.invitingUserId}
              userLoadError={admin.data.userLoadError}
              showAddUser={admin.users.showAddUser}
              setShowAddUser={admin.users.setShowAddUser}
              newUser={admin.users.newUser}
              setNewUser={admin.users.setNewUser}
              selectedEmployeeEmail={admin.users.selectedEmployeeEmail}
              setSelectedEmployeeEmail={admin.users.setSelectedEmployeeEmail}
              savingUser={admin.users.savingUser}
              isSuperAdmin={admin.isSuperAdmin}
              onSaveNewUser={admin.users.saveNewUser}
              onResendInvite={admin.users.resendInvite}
              onUpdateUserRole={admin.users.updateUserRole}
              onRemoveUser={admin.users.removeUser}
            />
          )}

          {/* Role Editor Modal */}
          <RoleFormModal
            isOpen={admin.roles.showRoleForm}
            onClose={() => admin.roles.setShowRoleForm(false)}
            editingRole={admin.roles.editingRole}
            roleForm={admin.roles.roleForm}
            setRoleForm={admin.roles.setRoleForm}
            savingRole={admin.roles.savingRole}
            isSuperAdmin={admin.isSuperAdmin}
            branches={admin.data.branches}
            userBranchId={admin.userBranchId}
            userBranchName={admin.userBranchName}
            onSaveRole={admin.roles.saveRole}
          />

          {/* Telegram Invite Modal */}
          {admin.users.telegramInviteModal && (
            <TelegramInviteModal
              isOpen={admin.users.telegramInviteModal.isOpen}
              onClose={() => admin.users.setTelegramInviteModal(null)}
              employeeName={admin.users.telegramInviteModal.employeeName}
              phone={admin.users.telegramInviteModal.phone}
              inviteLink={admin.users.telegramInviteModal.inviteLink}
              roleName={admin.users.telegramInviteModal.roleName}
            />
          )}
        </>
      )}
    </div>
  );
}
