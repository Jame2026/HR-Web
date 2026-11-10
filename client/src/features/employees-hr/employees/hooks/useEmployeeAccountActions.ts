import { useCallback, useState } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { sendUserInvite, createPhoneUserAccount } from "@/features/system-admin/admin/api";
import type { AppRole } from "../types";

export function useEmployeeAccountActions({ roles, actorName, roleName, loadEmployees }: { roles: AppRole[]; actorName: string; roleName: string; loadEmployees: () => void }) {
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const inviteUser = useCallback(
    async (email: string, firstName: string, lastName: string, empRole: string, empDisplayName?: string) => {
      if (!email) {
        toast("Missing email", "Cannot invite employee without an email address.", "error");
        return false;
      }
      setInvitingId(email);
      try {
        const staffRole = roles.find((r) => r.name.toLowerCase() === "staff") || roles[0];
        const roleId = staffRole?.id ? String(staffRole.id) : null;
        const displayName = empDisplayName?.trim() || `${lastName} ${firstName}`.trim();

        const { res, result } = await sendUserInvite({
          email,
          display_name: displayName,
          role_id: roleId,
        });

        if (!res.ok || result.error) {
          const detailMsg = [result.error, result.detail].filter(Boolean).join(" ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ");
          toast("Invitation Failed", detailMsg || "Could not send invite.", "error");
          return false;
        }

        toast("Invite Sent", `Sent invitation to ${email}`, "success");
        await logActivity({
          module: "employees",
          action: "invited",
          entityType: "employee",
          actorName,
          actorRole: roleName,
          description: `Invited user ${email} as ${empRole || "Staff"}`,
        });
        loadEmployees();
        return true;
      } catch (err: any) {
        toast("Error", err.message || "Failed to invite user.", "error");
        return false;
      } finally {
        setInvitingId(null);
      }
    },
    [roles, actorName, roleName, loadEmployees]
  );

  const setUpPhoneUser = useCallback(
    async (data: {
      employeeId: string;
      phone: string;
      password?: string;
      displayName: string;
      roleId?: string | number | null;
      sendInvite?: boolean;
    }) => {
      try {
        const { res, result } = await createPhoneUserAccount({
          employeeId: data.employeeId,
          phone: data.phone,
          password: data.password,
          displayName: data.displayName,
          roleId: data.roleId || null,
          sendInvite: data.sendInvite,
        });

        if (!res.ok || result.error) {
          const detailMsg = [result.error, result.detail].filter(Boolean).join(" ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ");
          toast("Setup Failed", detailMsg || "Could not set up phone account.", "error");
          return false;
        }

        toast(
          data.sendInvite ? "Invite Ready" : "Account Created",
          data.sendInvite
            ? `Telegram invite link generated for ${data.displayName}`
            : `Account successfully created for ${data.displayName}`,
          "success"
        );
        await logActivity({
          module: "employees",
          action: "created",
          entityType: "employee",
          entityId: data.employeeId,
          actorName,
          actorRole: roleName,
          description: data.sendInvite
            ? `Generated Telegram setup invite for ${data.displayName} (${data.phone})`
            : `Set up phone account and password for ${data.displayName} (${data.phone})`,
        });
        loadEmployees();
        return result.invite_link ? (result.invite_link as string) : true;
      } catch (err: any) {
        toast("Error", err.message || "Failed to set up account.", "error");
        return false;
      }
    },
    [actorName, roleName, loadEmployees]
  );

  return { invitingId, inviteUser, setUpPhoneUser };
}
