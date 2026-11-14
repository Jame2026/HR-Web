import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { NewUserState } from "../types";

interface AddUserAccountTypeBarProps {
  accountType: "email" | "phone";
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  onSwitchAccountType: (type: "email" | "phone") => void;
}

export function AddUserAccountTypeBar({
  accountType,
  newUser,
  setNewUser,
  onSwitchAccountType,
}: AddUserAccountTypeBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
      {/* Segmented Account Type Tabs */}
      <div className="flex items-center gap-1.5 p-0.5 bg-muted rounded-lg border border-border">
        <button
          type="button"
          onClick={() => onSwitchAccountType("email")}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            accountType === "email"
              ? "bg-white text-primary dark:text-sky-400 shadow-xs"
              : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"
          }`}
        >
          <i className="ri-mail-line text-xs" />
          <span>{$ui("Email Account")}</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchAccountType("phone")}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            accountType === "phone"
              ? "bg-white text-primary dark:text-sky-400 shadow-xs"
              : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"
          }`}
        >
          <i className="ri-phone-line text-xs" />
          <span>{$ui("Phone Account")}</span>
        </button>
      </div>

      {/* Invite Delivery Option */}
      {accountType === "email" ? (
        <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-foreground">
          <input
            type="checkbox"
            id="sendInvite"
            checked={newUser.sendInvite}
            onChange={(e) => setNewUser((p) => ({ ...p, sendInvite: e.target.checked }))}
            className="rounded border-input text-primary focus:ring-0 cursor-pointer"
          />
          <span>{$ui("Send invitation email to set password")}</span>
        </label>
      ) : (
        <div className="flex items-center gap-4 text-xs text-foreground">
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="radio"
              name="phoneAccountMode"
              checked={newUser.sendInvite}
              onChange={() => setNewUser((p) => ({ ...p, sendInvite: true }))}
              className="text-primary focus:ring-0 cursor-pointer"
            />
            <span>{$ui("Invite via Telegram link")}</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="radio"
              name="phoneAccountMode"
              checked={!newUser.sendInvite}
              onChange={() => setNewUser((p) => ({ ...p, sendInvite: false }))}
              className="text-primary focus:ring-0 cursor-pointer"
            />
            <span>{$ui("Set password manually")}</span>
          </label>
        </div>
      )}
    </div>
  );
}
