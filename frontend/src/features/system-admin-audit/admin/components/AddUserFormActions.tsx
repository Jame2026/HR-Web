import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { LoaderCircle, MailPlus, Send, UserPlus } from "lucide-react";
import type { NewUserState } from "../types";

interface AddUserFormActionsProps {
  savingUser: boolean;
  accountType: "email" | "phone";
  newUser: NewUserState;
  isSubmitDisabled: boolean;
  onClose: () => void;
  onSaveUser: () => void;
}

function submitAction(accountType: "email" | "phone", sendInvite: boolean) {
  if (accountType === "phone") {
    return sendInvite
      ? { label: "Send Telegram setup link", icon: Send }
      : { label: "Create phone account", icon: UserPlus };
  }
  return sendInvite
    ? { label: "Send invitation & save", icon: MailPlus }
    : { label: "Create user", icon: UserPlus };
}

export function AddUserFormActions({
  savingUser,
  accountType,
  newUser,
  isSubmitDisabled,
  onClose,
  onSaveUser,
}: Readonly<AddUserFormActionsProps>) {
  const $ui = useAppUiText();
  const { label, icon } = submitAction(accountType, Boolean(newUser.sendInvite));
  const Icon = savingUser ? LoaderCircle : icon;

  return (
    <div className="flex flex-col-reverse gap-2 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:justify-end sm:gap-3 dark:border-border">
      <button
        type="button"
        onClick={onClose}
        className="h-11 cursor-pointer rounded-[8px] px-5 text-sm font-semibold text-[#0F172A] hover:bg-accent dark:text-foreground"
      >
        {$ui("Cancel")}
      </button>
      <button
        type="button"
        onClick={onSaveUser}
        disabled={isSubmitDisabled}
        aria-busy={savingUser}
        className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon className={`size-4 ${savingUser ? "animate-spin" : ""}`} aria-hidden />
        {savingUser ? $ui("Saving...") : $ui(label)}
      </button>
    </div>
  );
}
