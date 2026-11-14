import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { UserAssignment } from "../types";

interface PhonePasswordSuccessViewProps {
  user: UserAssignment;
  phone: string;
  newPhonePassword: string;
  copied: boolean;
  onCopyCredentials: () => void;
  onClose: () => void;
}

export function PhonePasswordSuccessView({
  user,
  phone,
  newPhonePassword,
  copied,
  onCopyCredentials,
  onClose,
}: PhonePasswordSuccessViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-6 space-y-4">
      <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3">
        <i className="ri-checkbox-circle-fill text-emerald-600 dark:text-emerald-400 text-xl shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-900 dark:text-emerald-200">
          <p className="font-bold text-sm text-emerald-950 dark:text-emerald-100 mb-0.5">{$ui("Password Successfully Saved")}</p>
          <p><strong>{user.display_name || $ui("Staff")}</strong>{" "}{$ui("can now log in using this password.")}</p>
        </div>
      </div>

      <div className="bg-muted border border-border rounded-xl p-4 space-y-2 text-xs">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">{$ui("Phone:")}</span>
          <span className="font-mono font-bold text-foreground">{phone}</span>
        </div>
        <div className="flex justify-between items-center pt-2 border-t border-border">
          <span className="text-muted-foreground">{$ui("New Password:")}</span>
          <span className="font-mono font-bold text-primary dark:text-sky-300">{newPhonePassword}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onCopyCredentials}
        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
          copied ? "bg-emerald-600 text-primary-foreground" : "bg-primary text-primary-foreground hover:bg-[#1d3066]"
        }`}
      >
        <i className={copied ? "ri-check-double-line text-sm" : "ri-file-copy-line text-sm"} />
        <span>{copied ? $ui("Copied to Clipboard!") : $ui("Copy Login Info to Share")}</span>
      </button>

      <button
        type="button"
        onClick={onClose}
        className="w-full py-2.5 px-4 border border-border text-foreground hover:bg-accent rounded-xl text-xs font-bold transition-colors cursor-pointer"
      >{$ui("Close")}</button>
    </div>
  );
}
