import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { NewUserState } from "../types";

interface AddUserPhoneSectionProps {
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  onGeneratePassword: () => void;
}

export function AddUserPhoneSection({
  newUser,
  setNewUser,
  showPassword,
  setShowPassword,
  onGeneratePassword,
}: AddUserPhoneSectionProps) {
  const $ui = useAppUiText();
  if (newUser.sendInvite) {
    return (
      <div className="p-3 bg-muted border border-border rounded-lg text-xs text-foreground">
        <p>{$ui("A secure 24-hour setup link will be generated. You can share it directly to")}{" "}
          <strong className="text-foreground">{newUser.phone || $ui("the employee")}</strong>{$ui("on Telegram so they can create their own password.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 pt-1 border-t border-border">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-foreground">{$ui("Initial Password")}<span className="text-red-500">*</span>
        </label>
        <button
          type="button"
          onClick={onGeneratePassword}
          className="text-[11px] font-medium text-primary dark:text-sky-400 hover:underline cursor-pointer"
        >{$ui("Auto-Generate Password")}</button>
      </div>
      <div className="relative max-w-sm">
        <input
          type={showPassword ? "text" : "password"}
          value={newUser.password || ""}
          onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
          placeholder={$ui("Minimum 6 characters")}
          className="w-full pl-3 pr-8 py-2 bg-white border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary h-[36px]"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
        >
          <i className={showPassword ? "ri-eye-off-line text-xs" : "ri-eye-line text-xs"} />
        </button>
      </div>
    </div>
  );
}
