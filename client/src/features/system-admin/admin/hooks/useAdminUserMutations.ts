import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { invalidatePermissionsCache } from "@/hooks/usePermissions";
import type { AppRole, NewUserState, UserAssignment } from "../types";
import { manageUserRole } from "../api";
import {
  type TelegramInviteModalState,
  createPhoneAccountService,
  createEmailAccountService,
  resendInviteService,
  deleteUserAssignmentService,
} from "./userMutationHelpers";

export type { TelegramInviteModalState };

interface UseAdminUserMutationsProps {
  users: UserAssignment[];
  setUsers: React.Dispatch<React.SetStateAction<UserAssignment[]>>;
  roles: AppRole[];
  isSuperAdmin: boolean;
  currentUserEmail?: string;
  showToast: (msg: string, type?: "ok" | "err") => void;
  loadData: () => Promise<void>;
}

export function useAdminUserMutations({
  users,
  setUsers,
  roles,
  isSuperAdmin,
  currentUserEmail,
  showToast,
  loadData,
}: UseAdminUserMutationsProps) {
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState<NewUserState>({
    email: "",
    phone: "",
    display_name: "",
    role_id: "",
    sendInvite: true,
  });
  const [selectedEmployeeEmail, setSelectedEmployeeEmail] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [invitingUserId, setInvitingUserId] = useState<number | null>(null);
  const [telegramInviteModal, setTelegramInviteModal] = useState<TelegramInviteModalState | null>(null);

  const addCurrentUser = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    if (users.some((u) => u.user_id === user.id)) {
      showToast("You are already in the list", "err");
      return;
    }
    const { error } = await supabase.from("user_role_assignments").insert({
      user_id: user.id,
      email: user.email || "",
      display_name: (user.user_metadata?.display_name as string) || "",
      role_id: null,
    });
    if (error) {
      showToast("Failed to add current user", "err");
      return;
    }
    showToast("Added current user");
    loadData();
  }, [users, showToast, loadData]);

  const saveNewUser = useCallback(async () => {
    const isPhoneAccount = newUser.accountType === "phone" || (!newUser.email && Boolean(newUser.phone));

    setSavingUser(true);

    if (isPhoneAccount) {
      const { error, telegramModal } = await createPhoneAccountService({ newUser, roles });
      setSavingUser(false);

      if (error) {
        showToast(error, "err");
        return;
      }

      if (telegramModal) {
        setTelegramInviteModal(telegramModal);
        showToast("Telegram setup link created!");
      } else {
        showToast("Phone account created successfully!");
      }

      setShowAddUser(false);
      setNewUser({ email: "", phone: "", password: "", display_name: "", role_id: "", sendInvite: true });
      setSelectedEmployeeEmail("");
      loadData();
      return;
    }

    const { error } = await createEmailAccountService({ newUser });
    setSavingUser(false);

    if (error) {
      showToast(error, "err");
      return;
    }

    showToast(
      newUser.sendInvite ? "Invite sent! User will receive an email to set up their account." : "User added!"
    );
    setShowAddUser(false);
    setNewUser({ email: "", phone: "", password: "", display_name: "", role_id: "", sendInvite: true });
    setSelectedEmployeeEmail("");
    loadData();
  }, [newUser, roles, showToast, loadData]);

  const resendInvite = useCallback(
    async (user: UserAssignment) => {
      setInvitingUserId(user.id);
      try {
        const { error, telegramModal } = await resendInviteService(user);
        setInvitingUserId(null);

        if (error) {
          showToast(error, "err");
          return;
        }

        if (telegramModal) {
          setTelegramInviteModal(telegramModal);
          showToast("Telegram setup link ready!");
        } else {
          showToast("Invite sent!");
        }
      } catch (err: any) {
        setInvitingUserId(null);
        showToast(err.message || "Failed to resend invite", "err");
      }
    },
    [showToast]
  );

  const updateUserRole = useCallback(
    async (targetUser: UserAssignment, roleId: number | null) => {
      const targetIsSuper = targetUser.app_roles?.is_admin || targetUser.app_roles?.name === "Super Admin";
      if (!isSuperAdmin && targetIsSuper) {
        showToast("Only Super Admin can modify Super Admin accounts", "err");
        return;
      }
      const nextRole = roles.find((role) => role.id === roleId) || null;
      if (!isSuperAdmin && nextRole?.is_admin) {
        showToast("Branch Admin cannot assign Super Admin role", "err");
        return;
      }

      const previousUsers = users;
      setUsers((cur) =>
        cur.map((u) =>
          u.id === targetUser.id
            ? {
                ...u,
                role_id: roleId,
                app_roles: nextRole
                  ? { id: nextRole.id, name: nextRole.name, color: nextRole.color, is_admin: nextRole.is_admin }
                  : null,
              }
            : u
        )
      );

      try {
        await manageUserRole(
          "update_role",
          targetUser.id > 0 ? targetUser.id : null,
          roleId,
          targetUser.email,
          targetUser.display_name
        );
        invalidatePermissionsCache();
        showToast("Role updated!");
        if (targetUser.id <= 0) loadData();
      } catch (error: any) {
        setUsers(previousUsers);
        showToast(error.message || "Failed to update role", "err");
      }
    },
    [users, roles, isSuperAdmin, setUsers, showToast, loadData]
  );

  const removeUser = useCallback(
    async (targetUser: UserAssignment) => {
      if (!isSuperAdmin && (targetUser.app_roles?.is_admin || targetUser.app_roles?.name === "Super Admin")) {
        showToast("Only Super Admin can remove Super Admin accounts", "err");
        return;
      }
      const previousUsers = users;
      setUsers((cur) => cur.filter((u) => u.id !== targetUser.id));

      try {
        await deleteUserAssignmentService(targetUser, currentUserEmail);
        showToast("User moved to Recycle Bin");
        loadData();
      } catch (error: any) {
        setUsers(previousUsers);
        showToast(error.message || "Failed to remove user", "err");
      }
    },
    [users, isSuperAdmin, setUsers, currentUserEmail, showToast, loadData]
  );

  return {
    showAddUser,
    setShowAddUser,
    newUser,
    setNewUser,
    selectedEmployeeEmail,
    setSelectedEmployeeEmail,
    savingUser,
    invitingUserId,
    addCurrentUser,
    saveNewUser,
    resendInvite,
    updateUserRole,
    removeUser,
    telegramInviteModal,
    setTelegramInviteModal,
  };
}
