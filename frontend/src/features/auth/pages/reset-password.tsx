import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useResetPassword } from "../hooks/useResetPassword";
import { AuthPageLayout } from "../components/AuthPageLayout";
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
    <AuthPageLayout
      title={!hasSession && !checking
        ? $ui("This Link Has Already Been Used")
        : isInvite
        ? $ui("Set Up Your Account")
        : $ui("Set New Password")}
      subtitle={!hasSession && !checking
        ? $ui("Your account has already been activated with this setup link")
        : isInvite
        ? $ui("Create a password to activate your account")
        : $ui("Create a new password to access your account")}
    >
      {checking ? (
        <div className="flex flex-col items-center py-8 text-slate-500">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#2474e5] border-t-transparent" />
          <p className="mt-3 text-sm">{$ui("Verifying your reset authorization...")}</p>
        </div>
      ) : !hasSession ? (
        <ExpiredInvitePanel />
      ) : (
        <>
          {error && (
            <div role="alert" className="mb-6 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-600">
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
    </AuthPageLayout>
  );
}
