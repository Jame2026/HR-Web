import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";

interface Props {
  newPassword?: string;
  setNewPassword?: (p: string) => void;
  confirmPassword?: string;
  setConfirmPassword?: (p: string) => void;
  savingPassword?: boolean;
  onChangePassword?: () => void;
}

export const ProfilePasswordForm = memo(function ProfilePasswordForm({
  newPassword = "",
  setNewPassword,
  confirmPassword = "",
  setConfirmPassword,
  savingPassword = false,
  onChangePassword,
}: Props) {
  const $ui = useAppUiText();
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const isLen = newPassword.length >= 6;
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = isLen && isMatch && !savingPassword;

  const handleReset = () => {
    setNewPassword?.("");
    setConfirmPassword?.("");
  };

  return (
    <div className="max-w-xl">
      <form
        autoComplete="off"
        onSubmit={(e) => { e.preventDefault(); if (canSubmit) onChangePassword?.(); }}
        className="space-y-5"
      >
        <input type="text" name="prevent_autofill" className="hidden" tabIndex={-1} autoComplete="off" />
        <input type="password" name="prevent_autofill_pwd" className="hidden" tabIndex={-1} autoComplete="off" />

        <div>
          <h3 className="text-[11.5px] font-bold text-[#0088cc] dark:text-sky-400 uppercase tracking-wider flex items-center gap-2">
            <i className="ri-lock-password-line text-sm" />
            <span>{$ui("Change Account Password")}</span>
          </h3>
          <p className="text-muted-foreground text-xs mt-1">{$ui("Ensure your account is protected with a secure password (minimum 6 characters)")}</p>
        </div>

        <hr className="border-border" />

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1.5">{$ui("New Password")}<span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <i className="ri-lock-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
              <input
                type={showPass ? "text" : "password"}
                name="new_account_password"
                autoComplete="new-password"
                placeholder={$ui("Enter new password")}
                value={newPassword}
                onChange={(e) => setNewPassword?.(e.target.value)}
                className="w-full pl-9 pr-10 py-2 bg-white border border-input rounded-lg text-xs font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0088cc] focus:ring-1 focus:ring-[#0088cc] transition-all"
              />
              <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-1">
                <i className={showPass ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1.5">{$ui("Confirm New Password")}<span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <i className="ri-lock-check-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
              <input
                type={showConfirm ? "text" : "password"}
                name="confirm_new_account_password"
                autoComplete="new-password"
                placeholder={$ui("Re-enter new password")}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword?.(e.target.value)}
                className="w-full pl-9 pr-10 py-2 bg-white border border-input rounded-lg text-xs font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0088cc] focus:ring-1 focus:ring-[#0088cc] transition-all"
              />
              <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-1">
                <i className={showConfirm ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
              </button>
            </div>
          </div>
        </div>

        {newPassword.length > 0 && (
          <div className="p-3 bg-muted rounded-lg border border-border space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <i className={`text-sm ${isLen ? "ri-checkbox-circle-fill text-emerald-600" : "ri-close-circle-fill text-muted-foreground"}`} />
              <span className={isLen ? "text-foreground font-medium" : "text-muted-foreground"}>{$ui("At least 6 characters long")}</span>
            </div>
            <div className="flex items-center gap-2">
              <i className={`text-sm ${isMatch ? "ri-checkbox-circle-fill text-emerald-600" : confirmPassword ? "ri-close-circle-fill text-rose-600" : "ri-close-circle-fill text-muted-foreground"}`} />
              <span className={isMatch ? "text-foreground font-medium" : confirmPassword ? "text-rose-600" : "text-muted-foreground"}>
                {confirmPassword && !isMatch ? $ui("Passwords do not match") : $ui("Passwords match")}
              </span>
            </div>
          </div>
        )}

        <hr className="border-border" />

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0088cc] hover:bg-[#0077b3] disabled:bg-slate-300 text-white font-semibold text-xs rounded-lg shadow-sm transition-all cursor-pointer active:scale-95 disabled:cursor-not-allowed"
          >
            {savingPassword ? <><i className="ri-loader-4-line animate-spin text-xs" /><span>{$ui("Updating Password...")}</span></> : <><i className="ri-save-line text-xs" /><span>{$ui("Update Password")}</span></>}
          </button>
          {(newPassword || confirmPassword) && (
            <button type="button" onClick={handleReset} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-muted hover:bg-slate-200 text-foreground text-xs font-semibold rounded-lg transition-all cursor-pointer active:scale-95 border border-border">
              <i className="ri-refresh-line text-xs" /><span>{$ui("Reset")}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
});
