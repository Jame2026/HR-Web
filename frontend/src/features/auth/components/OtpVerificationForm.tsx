import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { isPhoneIdentifier, isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { AuthButton } from "./AuthButton";

interface OtpVerificationFormProps {
  email: string;
  otp: string[];
  otpInputRef: React.MutableRefObject<(HTMLInputElement | null)[]>;
  loading: boolean;
  rememberDevice: boolean;
  setRememberDevice: (remember: boolean) => void;
  resendCooldown: number;
  onOtpChange: (index: number, value: string) => void;
  onOtpKeyDown: (index: number, e: React.KeyboardEvent) => void;
  onSubmit: (otpValue?: string) => void;
  onResend: () => void;
  onBackToLogin: () => void;
}

export const OtpVerificationForm = memo(function OtpVerificationForm({
  email,
  otp,
  otpInputRef,
  loading,
  rememberDevice,
  setRememberDevice,
  resendCooldown,
  onOtpChange,
  onOtpKeyDown,
  onSubmit,
  onResend,
  onBackToLogin,
}: OtpVerificationFormProps) {
  const $ui = useAppUiText();
  const isPhone = isPhoneIdentifier(email) || isPhoneSyntheticEmail(email);
  const displayTarget = isPhone
    ? formatDisplayPhone(syntheticEmailToPhone(email))
    : email;

  return (
    <div className="space-y-4">
      <div className="text-center">
        {isPhone ? (
          <>
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#229ED9]/10 text-[#229ED9] dark:bg-[#229ED9]/20">
              <i className="ri-telegram-fill text-2xl" />
            </div>
            <p className="text-xs text-slate-600">{$ui("We sent a 6-digit verification code to Telegram")}</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 break-all text-sm font-semibold text-slate-800">
              <i className="ri-telegram-line text-[#229ED9]" />
              <span>{displayTarget}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">{$ui("Check your Telegram app or group messages")}</p>
          </>
        ) : (
          <>
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
              <i className="ri-shield-check-line text-2xl text-[#2161d1] dark:text-primary" />
            </div>
            <p className="text-xs text-slate-600">{$ui("We sent a 6-digit code to")}</p>
            <p className="mt-1 break-all text-sm font-semibold text-slate-800">{email}</p>
          </>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {otp.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { otpInputRef.current[i] = el; }}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            aria-label={`${$ui("Enter verification code")} ${i + 1}`}
            value={digit}
            onChange={(e) => onOtpChange(i, e.target.value)}
            onKeyDown={(e) => onOtpKeyDown(i, e)}
            className="h-11 w-full min-w-0 rounded-md border border-[#cbd5e1] bg-[#fbfdff] text-center text-xl font-semibold text-slate-800 outline-none transition-all focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30 sm:h-12"
          />
        ))}
      </div>

      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => setRememberDevice(e.target.checked)}
          className="h-4 w-4 rounded border-[#cbd5e1] accent-[#2161d1] focus:ring-blue-100"
        />
        <span className="text-xs text-slate-600">{$ui("Remember this device for 3 days")}</span>
      </label>

      <AuthButton
        type="button"
        onClick={() => onSubmit()}
        disabled={loading || otp.some((d) => !d)}
      >
        {loading ? $ui("Verifying...") : $ui("Verify")}
      </AuthButton>

      <div className="space-y-2 text-center">
        <p className="text-xs text-slate-500">{$ui("Didn't receive the code?")}{" "}
          {resendCooldown > 0 ? (
            <span className="text-slate-500">{$ui("Resend in")}{" "}{resendCooldown}s</span>
          ) : (
            <button
              type="button"
              onClick={onResend}
              className="cursor-pointer font-semibold text-[#2161d1] hover:underline dark:text-primary"
            >{$ui("Resend Code")}</button>
          )}
        </p>
        <button
          type="button"
          onClick={onBackToLogin}
          className="cursor-pointer text-xs text-slate-500 transition-colors hover:text-slate-800 dark:hover:text-foreground"
        >
          <i className="ri-arrow-left-line mr-1" />{$ui("Back to Sign In")}</button>
      </div>
    </div>
  );
});
