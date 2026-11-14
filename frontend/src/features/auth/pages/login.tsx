import LanguageSwitcher from "@/components/layout/topbar/LanguageSwitcher";
﻿import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useLogin } from "../hooks/useLogin";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { OtpVerificationForm } from "../components/OtpVerificationForm";

export default function LoginPage() {
  const $ui = useAppUiText();
  const {
    step,
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    otp,
    error,
    loading,
    rememberDevice,
    setRememberDevice,
    resendCooldown,
    telegramBotUrl,
    setTelegramBotUrl,
    otpInputRef,
    isLocked,
    lockoutSeconds,
    singleAttemptAllowed,
    attemptsRemaining,
    handlePasswordSubmit,
    handleOtpChange,
    handleOtpKeyDown,
    handleOtpSubmit,
    handleResend,
    handleBackToLogin,
  } = useLogin();

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F5F5F0] p-4 pt-20 pb-8">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <div className="w-full max-w-md bg-white rounded-2xl p-8 md:p-10 border border-border shadow-xs">
        <div className="text-center mb-8">
          <img src="/logo-mark.png" alt="HRM_OPS Logo" className="w-20 h-20 object-contain mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#1A1A1A]">HRM_OPS</h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            {telegramBotUrl
              ? $ui("Connect Telegram to continue")
              : step === "password"
              ? $ui("Sign in to your account")
              : $ui("Enter verification code")}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-[12px] text-red-600">
            {$ui(error)}
          </div>
        )}

        {telegramBotUrl ? (
          <div className="space-y-4">
            <div className="p-4 bg-sky-50/80 border border-sky-200/80 rounded-xl text-center space-y-2">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto shadow-xs text-[#229ED9]">
                <i className="ri-telegram-fill text-2xl" />
              </div>
              <h3 className="text-[14px] font-bold text-foreground">{$ui("Connect Your Telegram")}</h3>
              <p className="text-[12px] text-foreground leading-relaxed">{$ui("To receive your login verification codes directly on Telegram for free, link your phone number with")}<strong>{$ui("@HRM_OPS_bot")}</strong>.
              </p>
            </div>

            <div className="space-y-2.5">
              <a
                href={telegramBotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-[#229ED9] text-white rounded-lg text-[13px] font-semibold hover:bg-[#1C8EC4] transition-all active:scale-[0.98] shadow-xs cursor-pointer"
              >
                <i className="ri-telegram-line text-lg" />
                <span>{$ui("1. Open @HRM_OPS_bot & Tap Start")}</span>
              </a>

              <button
                type="button"
                onClick={() => handlePasswordSubmit()}
                disabled={loading}
                className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                <i className="ri-check-line text-lg" />
                <span>{loading ? $ui("Verifying...") : $ui("2. I've Connected, Send My Code")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTelegramBotUrl(null)}
              className="w-full text-center text-[12px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer pt-1"
            >
              <i className="ri-arrow-left-line mr-1" />{$ui("Back to Sign In")}</button>
          </div>
        ) : step === "password" ? (
          <PasswordLoginForm
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            loading={loading}
            isLocked={isLocked}
            lockoutSeconds={lockoutSeconds}
            singleAttemptAllowed={singleAttemptAllowed}
            attemptsRemaining={attemptsRemaining}
            onSubmit={handlePasswordSubmit}
          />
        ) : (
          <OtpVerificationForm
            email={email}
            otp={otp}
            otpInputRef={otpInputRef}
            loading={loading}
            rememberDevice={rememberDevice}
            setRememberDevice={setRememberDevice}
            resendCooldown={resendCooldown}
            onOtpChange={handleOtpChange}
            onOtpKeyDown={handleOtpKeyDown}
            onSubmit={handleOtpSubmit}
            onResend={handleResend}
            onBackToLogin={handleBackToLogin}
          />
        )}
      </div>
    </div>
  );
}
