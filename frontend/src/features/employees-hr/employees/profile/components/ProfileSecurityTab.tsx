import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, memo } from "react";
import { getPrivacyPin, setPrivacyPin, removePrivacyPin } from "@/lib/privacyPin";

interface ProfileSecurityTabProps {
  email?: string;
  isSuperAdmin?: boolean;
}

export const ProfileSecurityTab = memo(function ProfileSecurityTab({
  email,
  isSuperAdmin = false,
}: ProfileSecurityTabProps) {
  const $ui = useAppUiText();
  const [turnOn, setTurnOn] = useState(false);
  const [pinCode, setPinCode] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    const stored = getPrivacyPin(email);
    if (stored) {
      setTurnOn(true);
      setPinCode(stored);
      setConfirmPin(stored);
    }
  }, [email, isSuperAdmin]);

  if (!isSuperAdmin) {
    return (
      <div className="py-12 text-center text-muted-foreground text-xs">
        <i className="ri-shield-keyhole-line text-3xl mb-2 text-muted-foreground block" />
        <p className="font-semibold text-foreground">{$ui("Access Restricted")}</p>
        <p className="text-muted-foreground mt-1">{$ui("Only Super Admins can view and update the Privacy PIN Code.")}</p>
      </div>
    );
  }

  const handleToggle = (checked: boolean) => {
    setTurnOn(checked);
    if (!checked) {
      removePrivacyPin(email);
      setPinCode("");
      setConfirmPin("");
    }
  };

  const handleSavePin = () => {
    if (pinCode && pinCode === confirmPin) {
      setPrivacyPin(pinCode, email);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }
  };

  return (
    <div className="w-full">
      {/* Header */}
      <div className="pb-4 mb-5 border-b border-border flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <i className="ri-shield-check-line text-primary dark:text-sky-400 text-base" />{$ui("Privacy PIN & Security")}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Configure secure master PIN code to protect sensitive operations")}</p>
        </div>
      </div>

      {/* Main Privacy PIN Settings */}
      <div className="max-w-md space-y-4">
        <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-muted">
          <div>
            <span className="text-xs font-bold text-foreground block">{$ui("Enable Privacy PIN Protection")}</span>
            <span className="text-[11px] text-muted-foreground">{$ui("Require PIN confirmation for sensitive administrative actions")}</span>
          </div>
          <button
            type="button"
            onClick={() => handleToggle(!turnOn)}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
              turnOn ? "bg-primary dark:bg-sky-500" : "bg-slate-300 dark:bg-slate-700"
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                turnOn ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {turnOn && (
          <div className="p-4 bg-white rounded-xl border border-border space-y-3.5 shadow-2xs">
            <div>
              <label className="text-[11px] font-bold text-foreground block mb-1">{$ui("Enter 4 to 6-Digit PIN Code")}</label>
              <div className="relative">
                <i className="ri-lock-password-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
                <input
                  type="password"
                  maxLength={6}
                  placeholder="••••"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full pl-8 pr-3 py-2 bg-muted border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-400"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-foreground block mb-1">{$ui("Confirm PIN Code")}</label>
              <div className="relative">
                <i className="ri-lock-password-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
                <input
                  type="password"
                  maxLength={6}
                  placeholder="••••"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full pl-8 pr-3 py-2 bg-muted border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSavePin}
                disabled={!pinCode || pinCode !== confirmPin}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary dark:bg-blue-600 hover:bg-primary dark:hover:bg-blue-500 text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-40 active:scale-95"
              >
                <i className="ri-save-line text-xs" />
                <span>{$ui("Save PIN Code")}</span>
              </button>
              {savedSuccess && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold animate-in fade-in">
                  <i className="ri-checkbox-circle-fill text-xs" />{$ui("PIN Saved Successfully!")}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
