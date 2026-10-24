import { supabase } from "@/lib/supabase";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import type { AppRole, NewUserState, UserAssignment } from "../types";
import { getInviteError, manageUserRole, sendUserInvite, createPhoneUserAccount } from "../api";

export interface TelegramInviteModalState {
  isOpen: boolean;
  employeeName: string;
  phone: string;
  inviteLink: string;
  roleName?: string;
}

export async function createPhoneAccountService({
  newUser,
  roles,
}: {
  newUser: NewUserState;
  roles: AppRole[];
}): Promise<{
  error?: string;
  telegramModal?: TelegramInviteModalState;
}> {
  const phone = (newUser.phone || "").trim();
  if (!phone) {
    return { error: "Phone number is required" };
  }
  if (!newUser.sendInvite && (!newUser.password || newUser.password.length < 6)) {
    return { error: "Password must be at least 6 characters long" };
  }

  const displayName = newUser.display_name?.trim() || `Staff ${phone}`;
  const matchedRole = roles.find((r) => String(r.id) === String(newUser.role_id));
  const { res, result } = await createPhoneUserAccount({
    employeeId: newUser.employee_id,
    phone,
    password: newUser.password,
    displayName,
    roleId: newUser.role_id || null,
    sendInvite: newUser.sendInvite,
  });

  if (!res.ok || result.error) {
    return { error: result.error || "Failed to create phone account" };
  }

  let telegramModal: TelegramInviteModalState | undefined;
  if (newUser.sendInvite && result.invite_link) {
    telegramModal = {
      isOpen: true,
      employeeName: displayName,
      phone,
      inviteLink: result.invite_link,
      roleName: matchedRole?.name,
    };
  }

  return { telegramModal };
}

export async function createEmailAccountService({
  newUser,
}: {
  newUser: NewUserState;
}): Promise<{ error?: string }> {
  if (!newUser.email.trim()) {
    return { error: "Email is required" };
  }

  if (newUser.sendInvite) {
    const { res, result } = await sendUserInvite({
      email: newUser.email.trim(),
      display_name: newUser.display_name.trim() || null,
      role_id: newUser.role_id || null,
    });
    if (!res.ok || result.error) {
      return { error: getInviteError(result) };
    }
    return {};
  }

  const cleanEmail = newUser.email.trim().toLowerCase();
  const roleIdInt = newUser.role_id ? parseInt(newUser.role_id) : null;
  const displayNameStr = newUser.display_name.trim() || null;

  const { data: existing } = await supabase
    .from("user_role_assignments")
    .select("id")
    .ilike("email", cleanEmail)
    .maybeSingle();

  const { error } = existing
    ? await supabase
        .from("user_role_assignments")
        .update({
          display_name: displayNameStr,
          role_id: roleIdInt,
          deleted_at: null,
          deleted_by: null,
        })
        .eq("id", existing.id)
    : await supabase
        .from("user_role_assignments")
        .insert({ email: cleanEmail, display_name: displayNameStr, role_id: roleIdInt });

  if (error) {
    return { error: "Failed to add user. Email may already exist." };
  }
  return {};
}

export async function resendInviteService(user: UserAssignment): Promise<{
  error?: string;
  telegramModal?: TelegramInviteModalState;
}> {
  const isPhone = isPhoneSyntheticEmail(user.email);
  const { res, result } = await sendUserInvite({
    email: user.email,
    display_name: user.display_name,
    role_id: user.role_id ? String(user.role_id) : null,
  });

  if (!res.ok || result.error) {
    return { error: getInviteError(result) };
  }

  let telegramModal: TelegramInviteModalState | undefined;
  if (isPhone && result.invite_link) {
    const phone = syntheticEmailToPhone(user.email);
    telegramModal = {
      isOpen: true,
      employeeName: user.display_name || `Staff ${phone}`,
      phone,
      inviteLink: result.invite_link,
      roleName: user.app_roles?.name,
    };
  }

  return { telegramModal };
}

export async function deleteUserAssignmentService(
  targetUser: UserAssignment,
  currentUserEmail?: string
): Promise<void> {
  try {
    await manageUserRole(
      "delete_assignment",
      targetUser.id > 0 ? targetUser.id : null,
      null,
      targetUser.email,
      targetUser.display_name
    );
  } catch (edgeErr) {
    console.warn("manageUserRole edge call failed, attempting direct DB update:", edgeErr);
    const now = new Date().toISOString();
    const query = supabase
      .from("user_role_assignments")
      .update({ deleted_at: now, deleted_by: currentUserEmail || "Admin" });
    const { error: dbErr } =
      targetUser.id > 0
        ? await query.eq("id", targetUser.id)
        : await query.ilike("email", targetUser.email || "");
    if (dbErr) {
      throw new Error(dbErr.message || (edgeErr as any)?.message || "Failed to remove user");
    }
  }
}
