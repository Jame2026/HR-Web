import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { useLogin } from "../hooks/useLogin";
import { AuthButton } from "../components/AuthButton";
import { AuthPageLayout } from "../components/AuthPageLayout";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { OtpVerificationForm } from "../components/OtpVerificationForm";

export default function LoginPage() {
  const $ui = useAppUiText();
  const { user, loading: authLoading } = useAuth();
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

  // While the stored session is being resolved we cannot tell a signed-in visitor
  // from a new one, so show the same skeleton the guard does rather than a form
  // that is about to be replaced.
  if (authLoading) {
    return <PageLoadingSkeleton />;
  }

  if (user) {
    return <Navigate to="/self-service" replace />;
  }

  return (
    <AuthPageLayout
      title={telegramBotUrl
        ? $ui("Connect Your Telegram")
        : step === "password"
        ? $ui("Welcome back")
        : $ui("OTP Verification")}
      subtitle={telegramBotUrl
        ? $ui("Connect Telegram to continue")
        : step === "password"
        ? $ui("Sign in to your account")
        : $ui("Enter verification code")}
    >
      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-600">
          {$ui(error)}
        </div>
      )}

      {telegramBotUrl ? (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/80 p-4 text-center dark:border-sky-800/60 dark:bg-sky-950/40">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#229ED9] shadow-xs dark:bg-sky-900/50">
              <i className="ri-telegram-fill text-2xl" />
            </div>
            <h2 className="text-sm font-bold text-foreground">{$ui("Connect Your Telegram")}</h2>
            <p className="text-xs leading-relaxed text-foreground">{$ui("To receive your login verification codes directly on Telegram for free, link your phone number with")}<strong>{$ui("@HRM_OPS_bot")}</strong>.
            </p>
          </div>

          <div className="space-y-2.5">
            <AuthButton asChild className="bg-[#229ED9] hover:bg-[#1C8EC4]">
              <a href={telegramBotUrl} target="_blank" rel="noopener noreferrer">
                <i className="ri-telegram-line text-lg" />
                <span>{$ui("1. Open @HRM_OPS_bot & Tap Start")}</span>
              </a>
            </AuthButton>

            <AuthButton
              type="button"
              onClick={() => handlePasswordSubmit()}
              disabled={loading}
              className="h-12 text-sm"
            >
              <i className="ri-check-line text-lg" />
              <span>{loading ? $ui("Verifying...") : $ui("2. I've Connected, Send My Code")}</span>
            </AuthButton>
          </div>

          <button
            type="button"
            onClick={() => setTelegramBotUrl(null)}
            className="w-full cursor-pointer pt-1 text-center text-xs text-muted-foreground transition-colors hover:text-foreground"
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
    </AuthPageLayout>
  );
}
