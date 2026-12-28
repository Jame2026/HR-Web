import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import { Mail, Phone } from "lucide-react";
import type { AppRole, UserAssignment } from "../types";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { UserRowActions } from "./UserRowActions";
import { RoleSelect } from "./RoleSelect";

/** Shared by the header and every row so the columns line up. */
export const USER_ROW_GRID =
  "lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.8fr)_minmax(0,1.7fr)_minmax(0,1fr)_2.5rem]";

const AVATAR_TONES = [
  "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200",
  "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
];

/** Display only: "+855 93 952 620" -> "+855 *** 952 620". */
function maskPhone(formatted: string) {
  const match = formatted.match(/^(\+855) .+ (\d{3}) (\d{3})$/);
  return match ? `${match[1]} *** ${match[2]} ${match[3]}` : `*** ${formatted.slice(-3)}`;
}

interface UserRowItemProps {
  user: UserAssignment;
  assignableRoles: AppRole[];
  isUnconfirmed: boolean;
  isSuperAdmin: boolean;
  invitingUserId: number | null;
  onUpdateUserRole: (user: UserAssignment, roleId: number | null) => void;
  onResendInvite: (user: UserAssignment) => void;
  onRemoveUser: (user: UserAssignment) => void;
  onOpenPhoneModal: (user: UserAssignment) => void;
}

export const UserRowItem = memo(function UserRowItem({
  user,
  assignableRoles,
  isUnconfirmed,
  isSuperAdmin,
  invitingUserId,
  onUpdateUserRole,
  onResendInvite,
  onRemoveUser,
  onOpenPhoneModal,
}: UserRowItemProps) {
  const $ui = useAppUiText();
  const isSuperUser = user.app_roles?.is_admin || user.app_roles?.name === "Super Admin";
  const canModifyUser = isSuperAdmin || !isSuperUser;
  const isPhoneUser = isPhoneSyntheticEmail(user.email);
  const hasConfirmedAccount = Boolean(user.user_id && !isUnconfirmed);
  const hasRoleAssigned = Boolean(user.role_id);
  const phoneDigits = isPhoneUser ? syntheticEmailToPhone(user.email) : "";
  const cleanPhoneFormatted = isPhoneUser ? formatDisplayPhone(phoneDigits) : "";
  const maskedPhone = isPhoneUser ? maskPhone(cleanPhoneFormatted) : "";
  const displayNameText = user.display_name || (isPhoneUser ? `Staff (${maskedPhone})` : user.email);
  const initials = (user.display_name || phoneDigits || user.email || "U").slice(0, 2).toUpperCase();

  const { buRoles, siteRoles, globalRoles } = useMemo(() => {
    const userBranch = user.branch_id;
    const userSite = user.default_work_location_id;

    const relevant = assignableRoles.filter((r) => {
      if (user.role_id && r.id === user.role_id) return true;
      const bIds = r.branch_ids || (r.branch_id ? r.branch_id.split(",").map((s) => s.trim()).filter(Boolean) : []);
      const isGlobal = bIds.length === 0 && !r.work_location_id;
      if (isGlobal) return true;
      if (userBranch && bIds.includes(userBranch)) {
        if (r.work_location_id) {
          return Boolean(userSite && r.work_location_id === userSite);
        }
        return true;
      }
      if (!userBranch && isSuperAdmin) return true;
      return false;
    });

    return {
      buRoles: relevant.filter((r) => {
        const bIds = r.branch_ids || (r.branch_id ? r.branch_id.split(",").map((s) => s.trim()).filter(Boolean) : []);
        return bIds.length > 0 && !r.work_location_id;
      }),
      siteRoles: relevant.filter((r) => Boolean(r.work_location_id)),
      globalRoles: relevant.filter((r) => {
        const bIds = r.branch_ids || (r.branch_id ? r.branch_id.split(",").map((s) => s.trim()).filter(Boolean) : []);
        return bIds.length === 0 && !r.work_location_id;
      }),
    };
  }, [user.branch_id, user.default_work_location_id, user.role_id, assignableRoles, isSuperAdmin]);

  const status = hasConfirmedAccount
    ? hasRoleAssigned
      ? { label: $ui("Active"), dot: "bg-green-600", title: isPhoneUser ? $ui("Active (Phone Login)") : $ui("Active") }
      : { label: $ui("Role Needed"), dot: "bg-amber-500", title: $ui("Role Needed") }
    : user.user_id && isUnconfirmed
      ? { label: $ui("Pending Invite"), dot: "bg-amber-500", title: $ui("Pending Invite") }
      : { label: $ui("No Login Account"), dot: "bg-slate-400", title: $ui("No Login Account") };
  const ContactIcon = isPhoneUser ? Phone : Mail;
  const tone = AVATAR_TONES[Math.abs(Number(user.id) || 0) % AVATAR_TONES.length];

  return (
    <div
      role="row"
      className={`grid min-h-16 grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-4 gap-y-2 px-4 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-base-200 ${USER_ROW_GRID}`}
    >
      <div role="cell" className="col-start-1 row-start-1 flex min-w-0 items-center gap-3">
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${tone}`}>
          {initials}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2">
            <p className="truncate text-sm font-bold text-foreground">{$ui(displayNameText)}</p>
            {isSuperUser && (
              <span className="d-badge d-badge-outline d-badge-warning d-badge-sm rounded-full text-[10px] font-bold">{$ui("Super Admin")}</span>
            )}
          </div>
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <ContactIcon className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{isPhoneUser ? maskedPhone : user.email}</span>
          </p>
        </div>
      </div>

      <div role="cell" className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-start-1">
        <p className="break-words text-sm font-semibold text-foreground">{user.branch_name || $ui("Headquarters")}</p>
        {user.site_name && <p className="break-words text-xs text-muted-foreground">{user.site_name}</p>}
      </div>

      <div role="cell" className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-3 lg:row-start-1">
        {canModifyUser ? (
          <RoleSelect
            value={user.role_id}
            ariaLabel={$ui("Role")}
            noRoleLabel={$ui("No Role (No Access)")}
            onChange={(roleId) => onUpdateUserRole(user, roleId)}
            groups={[
              { label: $ui("{{value0}} Roles", { value0: (user.branch_name || "Business Unit") }), roles: buRoles },
              { label: $ui("{{value0}} Roles", { value0: (user.site_name || "Site") }), roles: siteRoles },
              { label: $ui("Global Roles"), roles: globalRoles },
            ]}
          />
        ) : (
          <span className="text-sm text-muted-foreground">{user.app_roles?.name || $ui("Super Admin")}</span>
        )}
      </div>

      <div role="cell" title={status.title} className="col-span-2 flex items-center gap-2 text-sm text-foreground lg:col-span-1 lg:col-start-4 lg:row-start-1">
        <span className={`size-2.5 shrink-0 rounded-full ${status.dot}`} aria-hidden />
        {status.label}
      </div>

      <div role="cell" className="col-start-2 row-start-1 justify-self-end lg:col-start-5">
        <UserRowActions
          user={user}
          name={displayNameText}
          contact={isPhoneUser ? cleanPhoneFormatted : user.email}
          canModify={canModifyUser}
          isUnconfirmed={isUnconfirmed}
          isPhoneUser={isPhoneUser}
          invitingUserId={invitingUserId}
          onResendInvite={onResendInvite}
          onOpenPhoneModal={onOpenPhoneModal}
          onRemoveUser={onRemoveUser}
        />
      </div>
    </div>
  );
});
