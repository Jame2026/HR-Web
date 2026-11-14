import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import type { Employee, AppRole } from "../../types";
import { formatPhoneDisplay } from "@/lib/telegramInvite";
import type { SuccessData } from "./types";

interface SetUpPhoneAccountFormProps {
  employee: Employee;
  roles: AppRole[];
  selectedRoleId: string;
  setSelectedRoleId: (id: string) => void;
  onSubmit: (data: {
    employeeId: string;
    phone: string;
    password?: string;
    displayName: string;
    roleId?: string | number | null;
    sendInvite?: boolean;
  }) => Promise<boolean | string>;
  onSuccess: (data: SuccessData) => void;
  onClose: () => void;
}

export const SetUpPhoneAccountForm = memo(function SetUpPhoneAccountForm({
  employee,
  roles,
  selectedRoleId,
  setSelectedRoleId,
  onSubmit,
  onSuccess,
  onClose,
}: SetUpPhoneAccountFormProps) {
  const $ui = useAppUiText();
  const [mode, setMode] = useState<"invite" | "manual">("invite");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateRandomPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    let rand = "";
    for (let i = 0; i < 8; i++) {
      rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const generated = `Staff#${rand}`;
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!employee.phone?.trim()) {
      setError(appUiText("This employee does not have a phone number registered."));
      return;
    }

    if (mode === "manual") {
      if (password.length < 6) {
        setError(appUiText("Password must be at least 6 characters long."));
        return;
      }
      if (password !== confirmPassword) {
        setError(appUiText("Passwords do not match."));
        return;
      }
    }

    setSubmitting(true);
    try {
      const displayName =
        employee.display_name?.trim() ||
        employee.full_name?.trim() ||
        `${employee.last_name || ""} ${employee.first_name || ""}`.trim();
      const res = await onSubmit({
        employeeId: employee.id,
        phone: employee.phone.trim(),
        password: mode === "manual" ? password : undefined,
        displayName,
        roleId: selectedRoleId || null,
        sendInvite: mode === "invite",
      });

      if (res) {
        onSuccess({
          phone: employee.phone.trim(),
          name: displayName,
          password: mode === "manual" ? password : undefined,
          inviteLink: typeof res === "string" ? res : undefined,
        });
      }
    } catch (err: any) {
      setError(err.message || appUiText("Failed to set up account."));
    } finally {
      setSubmitting(false);
    }
  };

  const formattedPhone = employee.phone ? formatPhoneDisplay(employee.phone) : "";
  const fullName =
    employee.display_name?.trim() ||
    employee.full_name?.trim() ||
    `${employee.last_name || ""} ${employee.first_name || ""}`.trim() ||
    "Employee";

  return (
    <form onSubmit={handleFormSubmit} className="p-5 space-y-4 text-xs">
      {error && (
        <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <i className="ri-error-warning-line text-sm shrink-0" />
          <span>{$ui(error)}</span>
        </div>
      )}

      {/* Employee Info Card */}
      <div className="bg-muted border border-border rounded-md p-3 flex items-center justify-between">
        <div>
          <p className="font-semibold text-foreground text-xs">{fullName}</p>
          <p className="text-[11px] text-muted-foreground">{employee.department || $ui("No Department")}{" "}{$ui("&bull;")}{" "}{employee.position || $ui("Staff")}</p>
        </div>
        <div className="text-right">
          <span className="font-mono text-foreground font-medium">
            {formattedPhone || <span className="text-rose-500 font-normal">{$ui("No phone number")}</span>}
          </span>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode("invite")}
          className={`p-3 rounded-md border text-left transition-all cursor-pointer ${
            mode === "invite"
              ? "border-primary bg-blue-50/50 dark:bg-blue-950/20 text-primary dark:text-[#7ba3d4]"
              : "border-border bg-white text-foreground hover:border-input"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <i className="ri-telegram-fill text-base text-[#0284c7]" />
            <span className="font-semibold text-xs text-foreground">{$ui("Telegram Onboarding")}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">{$ui("Send one-time direct setup link to employee")}</p>
        </button>

        <button
          type="button"
          onClick={() => setMode("manual")}
          className={`p-3 rounded-md border text-left transition-all cursor-pointer ${
            mode === "manual"
              ? "border-primary bg-blue-50/50 dark:bg-blue-950/20 text-primary dark:text-[#7ba3d4]"
              : "border-border bg-white text-foreground hover:border-input"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <i className="ri-key-2-line text-base text-primary" />
            <span className="font-semibold text-xs text-foreground">{$ui("Direct Password")}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">{$ui("Set initial login password manually")}</p>
        </button>
      </div>

      {/* Role Selection */}
      <div>
        <label className="block text-foreground font-medium mb-1">{$ui("Assigned Role")}</label>
        <select
          value={selectedRoleId}
          onChange={(e) => setSelectedRoleId(e.target.value)}
          className="w-full h-8 px-2.5 rounded border border-input bg-white text-foreground text-xs focus:outline-none focus:border-primary"
        >
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {/* Manual Password Input */}
      {mode === "manual" && (
        <div className="space-y-3 pt-1">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-foreground font-medium">{$ui("New Password")}</label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-[11px] text-primary dark:text-[#7ba3d4] hover:underline font-medium cursor-pointer"
              >{$ui("Auto Generate")}</button>
            </div>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={$ui("Minimum 6 characters")}
              className="w-full h-8 px-2.5 rounded border border-input bg-white text-foreground text-xs focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-foreground font-medium mb-1">{$ui("Confirm Password")}</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={$ui("Re-enter password")}
              className="w-full h-8 px-2.5 rounded border border-input bg-white text-foreground text-xs focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="pt-3 border-t border-border flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-3.5 py-1.5 text-xs text-foreground hover:bg-accent rounded transition-colors cursor-pointer"
        >{$ui("Cancel")}</button>

        <button
          type="submit"
          disabled={submitting || !employee.phone?.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>{$ui("Saving...")}</span>
            </>
          ) : (
            <>
              <i className={mode === "invite" ? "ri-send-plane-line" : "ri-save-line"} />
              <span>{mode === "invite" ? $ui("Generate Telegram Invite") : $ui("Save Credentials")}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
});
