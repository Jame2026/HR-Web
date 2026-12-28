import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Ellipsis, KeyRound, LoaderCircle, MailCheck, MailPlus, Send, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { UserAssignment } from "../types";

interface UserRowActionsProps {
  user: UserAssignment;
  name: string;
  /** Full, unmasked phone number or email address. */
  contact: string;
  canModify: boolean;
  isUnconfirmed: boolean;
  isPhoneUser: boolean;
  invitingUserId: number | null;
  onResendInvite: (user: UserAssignment) => void;
  onOpenPhoneModal: (user: UserAssignment) => void;
  onRemoveUser: (user: UserAssignment) => void;
}

export function UserRowActions({
  user,
  name,
  contact,
  canModify,
  isUnconfirmed,
  isPhoneUser,
  invitingUserId,
  onResendInvite,
  onOpenPhoneModal,
  onRemoveUser,
}: UserRowActionsProps) {
  const $ui = useAppUiText();
  const inviting = invitingUserId === user.id;
  const InviteIcon = inviting ? LoaderCircle : isPhoneUser ? Send : isUnconfirmed ? MailPlus : MailCheck;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={$ui("Open actions for {{value0}}", { value0: name })}
          className="d-btn d-btn-ghost d-btn-square d-btn-sm"
        >
          {inviting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Ellipsis className="size-5" aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-[18rem]">
        <DropdownMenuLabel className="select-text break-all">{contact}</DropdownMenuLabel>
        {canModify && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={inviting} onSelect={() => onResendInvite(user)}>
              <InviteIcon className={inviting ? "animate-spin" : undefined} aria-hidden />
              {isPhoneUser
                ? $ui("Telegram invite & setup link")
                : isUnconfirmed
                  ? $ui("Resend invitation email link")
                  : $ui("User already confirmed their account")}
            </DropdownMenuItem>
            {isPhoneUser && (
              <DropdownMenuItem onSelect={() => onOpenPhoneModal(user)}>
                <KeyRound aria-hidden />
                {$ui("Reset or set phone account password manually")}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onRemoveUser(user)}
              className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
            >
              <Trash2 aria-hidden />
              {$ui("Remove user assignment")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
