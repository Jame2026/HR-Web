import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { Link } from "react-router-dom";
import { isPhoneIdentifier } from "@/lib/phoneUtils";
import { formatLockoutTimer } from "../utils/loginRateLimiter";
import { AuthButton } from "./AuthButton";

interface PasswordLoginFormProps {
  email: string;
  setEmail: (email: string) => void;
  password: string;
  setPassword: (password: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  isLocked?: boolean;
  lockoutSeconds?: number;
  singleAttemptAllowed?: boolean;
  attemptsRemaining?: number;
  onSubmit: (e: React.FormEvent) => void;
}

export const PasswordLoginForm = memo(function PasswordLoginForm({
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  loading,
  isLocked = false,
  lockoutSeconds = 0,
  singleAttemptAllowed = false,
  attemptsRemaining = 5,
  onSubmit,
}: PasswordLoginFormProps) {
  const $ui = useAppUiText();
  const isPhone = isPhoneIdentifier(email);

  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      <div>
        <label htmlFor="login-email" className="mb-1.5 block text-[13px] font-semibold text-slate-800">{$ui("Email or Phone Number")}</label>
        <div className="relative">
          <i
            aria-hidden="true"
            className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500 ${
              isPhone ? "ri-phone-line" : "ri-mail-line"
            }`}
          />
          <input
            id="login-email"
            type="text"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-md border border-[#cbd5e1] bg-[#fbfdff] pl-11 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
            placeholder={$ui("Enter your email or phone number")}
            autoComplete="username"
          />
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-4">
          <label htmlFor="login-password" className="block text-[13px] font-semibold text-slate-800">{$ui("Password")}</label>
          <Link to="/forgot-password" className="text-xs font-medium text-[#2161d1] hover:underline dark:text-primary">{$ui("Forgot password?")}</Link>
        </div>
        <div className="relative">
          <i aria-hidden="true" className="ri-lock-line pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500" />
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-md border border-[#cbd5e1] bg-[#fbfdff] pl-11 pr-12 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
            placeholder={$ui("Enter your password")}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none dark:hover:bg-accent dark:hover:text-foreground focus-visible:ring-2 focus-visible:ring-[#2474e5]"
            aria-label={showPassword ? $ui("Hide password") : $ui("Show password")}
          >
            <i className={showPassword ? "ri-eye-off-line text-lg" : "ri-eye-line text-lg"} />
          </button>
        </div>
      </div>

      {isLocked && (
        <div className="flex items-center gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 animate-in fade-in duration-200 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <i className="ri-alarm-warning-line shrink-0 text-lg text-amber-600 dark:text-amber-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">{$ui("Too Many Failed Attempts")}</p>
            <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">{$ui("Please wait")}<span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">{$ui(formatLockoutTimer(lockoutSeconds))}</span>{$ui("before trying again.")}</p>
          </div>
        </div>
      )}

      {!isLocked && singleAttemptAllowed && (
        <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
          <i className="ri-information-line shrink-0 text-base text-blue-600 dark:text-blue-400" />
          <span className="text-[11px] leading-relaxed">{$ui("You have")}<strong>{$ui("1 attempt remaining")}</strong>{$ui(". If incorrect, you will be locked out for a longer period.")}</span>
        </div>
      )}

      <AuthButton
        type="submit"
        disabled={loading || isLocked}
        className={isLocked
          ? "h-11 border-slate-300 bg-slate-300 text-slate-500 shadow-none hover:bg-slate-300 dark:border-border dark:bg-muted dark:text-muted-foreground dark:hover:bg-muted"
          : "h-11"}
      >
        {isLocked ? (
          <>
            <i className="ri-lock-2-line text-sm" />
            <span>{$ui("Please wait")}{" "}{$ui(formatLockoutTimer(lockoutSeconds))}</span>
          </>
        ) : loading ? (
          $ui("Signing in...")
        ) : (
          $ui("Sign In")
        )}
      </AuthButton>
    </form>
  );
});
