import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";

interface ProfileQuickContactsProps {
  employee: Employee;
  hasBiometric: boolean;
}

export const ProfileQuickContacts = memo(function ProfileQuickContacts({
  employee,
  hasBiometric,
}: ProfileQuickContactsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 border-t border-border">
      <div className="p-3 bg-muted rounded-xl border border-border flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0 text-sm font-bold">
          <i className="ri-mail-line" />
        </div>
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">{$ui("Email")}</span>
          <p className="text-xs font-semibold text-foreground truncate select-all">
            {employee.email && !isPhoneSyntheticEmail(employee.email) ? employee.email : $ui("Not assigned")}
          </p>
        </div>
      </div>

      <div className="p-3 bg-muted rounded-xl border border-border flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 text-sm font-bold">
          <i className="ri-phone-line" />
        </div>
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">{$ui("Phone")}</span>
          <p className="text-xs font-semibold text-foreground truncate select-all">
            {employee.phone || "—"}
          </p>
        </div>
      </div>

      <div className="p-3 bg-muted rounded-xl border border-border flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 text-sm font-bold">
          <i className="ri-fingerprint-line" />
        </div>
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">{$ui("Biometrics")}</span>
          <p className="text-xs font-semibold text-foreground truncate">
            {employee.biometric_user_id ? $ui("ID #{{value0}}", { value0: (employee.biometric_user_id) }) : hasBiometric ? $ui("Biometric Only") : $ui("Not Enrolled")}
          </p>
        </div>
      </div>
    </div>
  );
});
