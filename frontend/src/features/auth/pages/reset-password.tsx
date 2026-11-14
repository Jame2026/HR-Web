import LanguageSwitcher from "@/components/layout/topbar/LanguageSwitcher";
﻿import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useResetPassword } from "../hooks/useResetPassword";
import { ExpiredInvitePanel } from "../components/ExpiredInvitePanel";
import { NewPasswordForm } from "../components/NewPasswordForm";

export default function ResetPasswordPage() {
  const $ui = useAppUiText();
  const {
    password,
    setPassword,
    confirm,
    setConfirm,
    error,
    loading,
    checking,
    hasSession,
    invitedEmail,
    handleSubmit,
  } = useResetPassword();

  const searchParams = new URLSearchParams(window.location.search);
  const isInvite = searchParams.get("mode") === "invite" || !window.location.search.includes("type=recovery");

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F5F5F0] p-4 pt-20 pb-8">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <div className="w-full max-w-md bg-white rounded-2xl p-8 md:p-10 border border-border shadow-xs">
        <div className="text-center mb-8">
          <img src="/logo-mark.png" alt="HRM_OPS Logo" className="w-20 h-20 object-contain mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#1A1A1A]">
            {!hasSession && !checking
              ? $ui("This Link Has Already Been Used")
              : isInvite
              ? $ui("Set Up Your Account")
              : $ui("Set New Password")}
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            {!hasSession && !checking
              ? $ui("Your account has already been activated with this setup link")
              : isInvite
              ? $ui("Create a password to activate your account")
              : $ui("Create a new password to access your account")}
          </p>
        </div>

        {checking ? (
          <div className="flex flex-col items-center py-8 text-muted-foreground">
            <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-[12px] mt-3">{$ui("Verifying your reset authorization...")}</p>
          </div>
        ) : !hasSession ? (
          <ExpiredInvitePanel />
        ) : (
          <>
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-[12px] text-red-600">
                {$ui(error)}
              </div>
            )}

            <NewPasswordForm
              invitedEmail={invitedEmail}
              password={password}
              setPassword={setPassword}
              confirm={confirm}
              setConfirm={setConfirm}
              loading={loading}
              onSubmit={handleSubmit}
            />
          </>
        )}
      </div>
    </div>
  );
}
