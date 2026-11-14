import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { formatPhoneDisplay } from "@/lib/telegramInvite";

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
        <label className="block text-[12px] font-semibold text-foreground mb-1.5">
          {isPhone ? $ui("Invited Phone Number") : $ui("Invited Email")}
        </label>
        <div className="relative">
          <i
            className={`${
              isPhone ? "ri-phone-line" : "ri-mail-line"
            } absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none`}
          />
          <input
            type={isPhone ? "text" : "email"}
            value={displayContact}
            readOnly
            aria-label={isPhone ? $ui("Invited phone number") : $ui("Invited email")}
            className="w-full cursor-not-allowed bg-muted pl-10 pr-4 py-2.5 rounded-lg border border-border text-[13px] text-foreground font-semibold font-mono"
            placeholder={isPhone ? $ui("Loading phone number...") : $ui("Loading invited email...")}
          />
        </div>
      </div>

      <div>
        <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("New Password")}</label>
        <div className="relative">
          <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none" />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border text-[13px] text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
            placeholder={$ui("At least 6 characters")}
          />
        </div>
      </div>

      <div>
        <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Confirm Password")}</label>
        <div className="relative">
          <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none" />
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border text-[13px] text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
            placeholder={$ui("Re-enter your password")}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
      >
        {loading
          ? $ui("Activating Account...")
          : isPhone
          ? $ui("Set Password & Activate Account")
          : $ui("Create Account")}
      </button>
    </form>
  );
});
