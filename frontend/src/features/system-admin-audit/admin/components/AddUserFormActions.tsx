import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { NewUserState } from "../types";

interface AddUserFormActionsProps {
  savingUser: boolean;
  accountType: "email" | "phone";
  newUser: NewUserState;
  isSubmitDisabled: boolean;
  onClose: () => void;
  onSaveUser: () => void;
}

export function AddUserFormActions({
  savingUser,
  accountType,
  newUser,
  isSubmitDisabled,
  onClose,
  onSaveUser,
}: AddUserFormActionsProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent rounded-lg cursor-pointer transition-colors"
      >{$ui("Cancel")}</button>
      <button
        type="button"
        onClick={onSaveUser}
        disabled={isSubmitDisabled}
        className="flex items-center gap-1.5 px-4 py-2 bg-primary dark:bg-blue-600 text-primary-foreground rounded-lg text-xs font-bold hover:bg-[#1F336A] dark:hover:bg-blue-700 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed shadow-xs transition-colors"
      >
        {savingUser ? (
          <>
            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>{$ui("Saving...")}</span>
          </>
        ) : accountType === "phone" ? (
          newUser.sendInvite ? (
            <span>{$ui("Send Telegram Setup Link")}</span>
          ) : (
            <span>{$ui("Create Phone Account")}</span>
          )
        ) : newUser.sendInvite ? (
          <span>{$ui("Send Invitation & Save")}</span>
        ) : (
          <span>{$ui("Create User")}</span>
        )}
      </button>
    </div>
  );
}
