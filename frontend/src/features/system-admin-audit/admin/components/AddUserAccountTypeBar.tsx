import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { KeyRound, Mail, Phone, Send } from "lucide-react";
import type { NewUserState } from "../types";

interface AddUserAccountTypeBarProps {
  accountType: "email" | "phone";
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  onSwitchAccountType: (type: "email" | "phone") => void;
}

const ACCOUNT_TYPES = [
  { type: "email", label: "Email account", icon: Mail },
  { type: "phone", label: "Phone account", icon: Phone },
] as const;

const PHONE_MODES = [
  { sendInvite: true, label: "Telegram invite", icon: Send },
  { sendInvite: false, label: "Manual password", icon: KeyRound },
] as const;

const OPTION = "flex cursor-pointer select-none items-center gap-2 text-sm font-medium text-[#334155] dark:text-foreground";

export function AddUserAccountTypeBar({
  accountType,
  newUser,
  setNewUser,
  onSwitchAccountType,
}: Readonly<AddUserAccountTypeBarProps>) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 items-center gap-x-6 gap-y-3 sm:grid-cols-2">
      <div className="flex w-full gap-1 rounded-[10px] border border-[#E2E8F0] bg-slate-100 p-1 sm:w-fit dark:border-border dark:bg-muted">
        {ACCOUNT_TYPES.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            aria-pressed={accountType === type}
            onClick={() => onSwitchAccountType(type)}
            className={`flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] px-4 text-sm font-semibold transition-colors sm:flex-none ${
              accountType === type
                ? "bg-white text-primary shadow-sm dark:bg-background"
                : "text-[#64748B] hover:text-[#0F172A] dark:text-muted-foreground dark:hover:text-foreground"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {$ui(label)}
          </button>
        ))}
      </div>

      {accountType === "email" ? (
        <label className={`${OPTION} sm:justify-end`}>
          <input
            type="checkbox"
            checked={newUser.sendInvite}
            onChange={(e) => setNewUser((p) => ({ ...p, sendInvite: e.target.checked }))}
            className="size-4 cursor-pointer accent-primary"
          />
          {$ui("Send invitation email to set password")}
        </label>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:justify-end">
          {PHONE_MODES.map(({ sendInvite, label, icon: Icon }) => (
            <label key={label} className={OPTION}>
              <input
                type="radio"
                name="phoneAccountMode"
                checked={Boolean(newUser.sendInvite) === sendInvite}
                onChange={() => setNewUser((p) => ({ ...p, sendInvite }))}
                className="size-4 cursor-pointer accent-primary"
              />
              <Icon className={`size-4 ${Boolean(newUser.sendInvite) === sendInvite ? "text-primary" : ""}`} aria-hidden />
              {$ui(label)}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
