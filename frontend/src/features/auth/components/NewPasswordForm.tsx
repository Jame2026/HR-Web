import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { formatPhoneDisplay } from "@/lib/telegramInvite";
import { AuthButton } from "./AuthButton";

interface NewPasswordFormProps {
  invitedEmail: string;
  password: string;
  setPassword: (val: string) => void;
  confirm: string;
  setConfirm: (val: string) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const NewPasswordForm = memo(function NewPasswordForm({
  invitedEmail,
  password,
  setPassword,
  confirm,
  setConfirm,
  loading,
  onSubmit,
}: NewPasswordFormProps) {
  const $ui = useAppUiText();
  const isPhone = isPhoneSyntheticEmail(invitedEmail);
  const displayContact = isPhone
    ? formatPhoneDisplay(syntheticEmailToPhone(invitedEmail))
    : invitedEmail;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="invited-contact" className="mb-2 block text-[13px] font-semibold text-slate-800">
          {isPhone ? $ui("Invited Phone Number") : $ui("Invited Email")}
        </label>
        <div className="relative">
          <i
            aria-hidden="true"
            className={`${
              isPhone ? "ri-phone-line" : "ri-mail-line"
            } pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500`}
          />
          <input
            id="invited-contact"
            type={isPhone ? "text" : "email"}
            value={displayContact}
            readOnly
            aria-label={isPhone ? $ui("Invited phone number") : $ui("Invited email")}
            className="h-12 w-full cursor-not-allowed rounded-md border border-[#cbd5e1] bg-slate-100 pl-11 pr-4 font-mono dark:!bg-muted text-sm font-semibold text-slate-600 outline-none"
            placeholder={isPhone ? $ui("Loading phone number...") : $ui("Loading invited email...")}
          />
        </div>
      </div>

      <div>
        <label htmlFor="new-password" className="mb-2 block text-[13px] font-semibold text-slate-800">{$ui("New Password")}</label>
        <div className="relative">
          <i aria-hidden="true" className="ri-lock-line pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500" />
          <input
            id="new-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 w-full rounded-md border border-[#cbd5e1] bg-[#fbfdff] pl-11 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
            placeholder={$ui("At least 6 characters")}
            autoComplete="new-password"
          />
        </div>
      </div>

      <div>
        <label htmlFor="confirm-password" className="mb-2 block text-[13px] font-semibold text-slate-800">{$ui("Confirm Password")}</label>
        <div className="relative">
          <i aria-hidden="true" className="ri-lock-line pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500" />
          <input
            id="confirm-password"
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="h-12 w-full rounded-md border border-[#cbd5e1] bg-[#fbfdff] pl-11 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
            placeholder={$ui("Re-enter your password")}
            autoComplete="new-password"
          />
        </div>
      </div>

      <AuthButton type="submit" disabled={loading} className="h-auto min-h-12 py-3">
        {loading
          ? $ui("Activating Account...")
          : isPhone
          ? $ui("Set Password & Activate Account")
          : $ui("Create Account")}
      </AuthButton>
    </form>
  );
});
