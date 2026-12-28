import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { Clock, Eye, EyeOff } from "lucide-react";
import type { NewUserState } from "../types";
import { FIELD, FIELD_ERROR, HELPER, LABEL } from "./addUserStyles";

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
}: Readonly<AddUserPhoneSectionProps>) {
  const $ui = useAppUiText();
  const [touched, setTouched] = useState(false);
  const password = newUser.password || "";
  const tooShort = touched && password.length < 6;

  if (newUser.sendInvite) {
    return (
      <div className="flex items-center gap-3 rounded-[10px] bg-[#EFF6FF] p-3.5 text-sm text-[#334155] dark:bg-blue-950/50 dark:text-foreground">
        <Clock className="size-5 shrink-0 text-primary" aria-hidden />
        <p>{$ui("Share the link on Telegram. It expires in 24 hours.")}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="add-user-password" className={LABEL}>
            {$ui("Initial password")} <span className="text-red-500">*</span>
          </label>
          <button type="button" onClick={onGeneratePassword} className="cursor-pointer text-xs font-medium text-primary hover:underline">
            {$ui("Auto-generate password")}
          </button>
        </div>
        <div className="relative">
          <input
            id="add-user-password"
            type={showPassword ? "text" : "password"}
            value={password}
            required
            aria-invalid={tooShort}
            onBlur={() => setTouched(true)}
            onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
            className={`${FIELD} pr-11 ${tooShort ? FIELD_ERROR : ""}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? $ui("Hide password") : $ui("Show password")}
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[6px] text-[#64748B] hover:bg-accent"
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
        <p className={tooShort ? "mt-1.5 text-xs text-red-600 dark:text-red-400" : HELPER}>{$ui("Minimum 6 characters")}</p>
      </div>
    </div>
  );
}
