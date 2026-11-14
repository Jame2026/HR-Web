import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import { isPhoneIdentifier, isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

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
    <div className="space-y-5">
      <div className="text-center">
        {isPhone ? (
          <>
            <div className="w-14 h-14 bg-[#229ED9]/10 rounded-full flex items-center justify-center mx-auto mb-3 text-[#229ED9]">
              <i className="ri-telegram-fill text-3xl" />
            </div>
            <p className="text-[13px] text-foreground">{$ui("We sent a 6-digit verification code to Telegram")}</p>
            <p className="text-[15px] font-semibold text-foreground mt-1 flex items-center justify-center gap-1.5">
              <i className="ri-telegram-line text-[#229ED9]" />
              <span>{displayTarget}</span>
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">{$ui("Check your Telegram app or group messages")}</p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <i className="ri-shield-check-line text-2xl text-primary" />
            </div>
            <p className="text-[13px] text-foreground">{$ui("We sent a 6-digit code to")}</p>
            <p className="text-[13px] font-semibold text-foreground">{email}</p>
          </>
        )}
      </div>

      <div className="flex justify-center gap-2.5">
        {otp.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { otpInputRef.current[i] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => onOtpChange(i, e.target.value)}
            onKeyDown={(e) => onOtpKeyDown(i, e)}
            className="w-11 h-12 text-center text-[18px] font-semibold text-foreground border border-border rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
          />
        ))}
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={rememberDevice}
          onChange={(e) => setRememberDevice(e.target.checked)}
          className="w-4 h-4 rounded border-input text-primary focus:ring-primary/20"
        />
        <span className="text-[12px] text-foreground">{$ui("Remember this device for 3 days")}</span>
      </label>

      <button
        type="button"
        onClick={() => onSubmit()}
        disabled={loading || otp.some((d) => !d)}
        className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
      >
        {loading ? $ui("Verifying...") : $ui("Verify")}
      </button>

      <div className="text-center space-y-2">
        <p className="text-[12px] text-muted-foreground">{$ui("Didn't receive the code?")}{" "}
          {resendCooldown > 0 ? (
            <span className="text-muted-foreground">{$ui("Resend in")}{" "}{resendCooldown}s</span>
          ) : (
            <button
              type="button"
              onClick={onResend}
              className="text-primary font-semibold hover:underline cursor-pointer"
            >{$ui("Resend Code")}</button>
          )}
        </p>
        <button
          type="button"
          onClick={onBackToLogin}
          className="text-[12px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-line mr-1" />{$ui("Back to Sign In")}</button>
      </div>
    </div>
  );
});
