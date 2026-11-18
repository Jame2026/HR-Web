import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { Employee, AccountStatus, VisibleColumns, BiometricDeviceRef } from "../types";
import { isEmployeeBiometricEligible } from "../types";
import { getStatusMeta } from "../constants";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { formatBiometricId } from "@/lib/biometricUtils";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface EmployeesGridViewProps {
  employees: Employee[];
  accountStatus: Record<string, AccountStatus>;
  biometricDevices?: BiometricDeviceRef[];
  visibleColumns: VisibleColumns;
  canManage: boolean;
  invitingId?: string | null;
  deletingId: string | null;
  onInvite?: (e: Employee) => void;
  onSetUpPhoneAccount?: (e: Employee) => void;
  onDelete: (e: Employee) => void;
}

export const EmployeesGridView = memo(function EmployeesGridView({
  employees,
  accountStatus,
  biometricDevices = [],
  visibleColumns,
  canManage,
  invitingId,
  deletingId,
  onInvite,
  onSetUpPhoneAccount,
  onDelete,
}: EmployeesGridViewProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
      {employees.map((e) => {
        const acc =
          (e.email && accountStatus[e.email.toLowerCase()]) ||
          (e.phone && accountStatus[e.phone]) ||
          undefined;
        const isInvited = acc?.invited;
        const hasAccount = acc?.hasAccount;
        const isBiometricEligible = isEmployeeBiometricEligible(e, biometricDevices);
        const hasRealEmail = Boolean(e.email && !isPhoneSyntheticEmail(e.email));
        const effectivePhone = e.phone || (e.email && isPhoneSyntheticEmail(e.email) ? syntheticEmailToPhone(e.email) : null);
        const hasContact = hasRealEmail || Boolean(effectivePhone);

        return (
          <Link
            key={e.id}
            to={`/employees/${e.id}`}
            className="bg-white rounded-xl border border-border p-5 hover:shadow-xs hover:border-primary/30 transition-all cursor-pointer"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shadow-xs overflow-hidden border border-border">
                  {e.avatar_url ? (
                    <img src={e.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <DefaultAvatarSvg />
                  )}
                </div>
              </div>
              {visibleColumns.status && (
                <div className="flex max-w-[55%] flex-col items-end gap-1">
                  {e.current_change_status && (
                    <span className="max-w-full truncate rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300" title={e.current_change_status}>
                      {tx(e.current_change_status)}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${
                      getStatusMeta(e.status).bg
                    } ${getStatusMeta(e.status).text}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${getStatusMeta(e.status).dot}`} />
                    {tx(getStatusMeta(e.status).label)}
                  </span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="ui-text-title truncate">
                {formatKhmerFullName(e)}
              </h3>
              {e.biometric_user_id && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary border border-primary/20 shrink-0"
                  title={$ui("ZKTeco Machine Fingerprint/Face ID: {{value0}}", { value0: (e.biometric_user_id) })}
                >
                  <i className="ri-fingerprint-line text-[10px]" />
                  {formatBiometricId(e.biometric_user_id, e.branches?.name)}
                </span>
              )}
            </div>
            <p className="ui-text-secondary mb-3 truncate">
              {hasRealEmail ? (
                e.email
              ) : effectivePhone ? (
                <span className="ui-text-body inline-flex items-center gap-2">
                  <i className="ri-phone-line text-muted-foreground text-xs" />
                  {effectivePhone}
                </span>
              ) : isBiometricEligible ? (
                <span className="text-muted-foreground italic text-xs">{tx("No contact (Biometric only)")}</span>
              ) : (
                <span className="text-muted-foreground italic text-xs">{tx("No contact info")}</span>
              )}
            </p>
            <div className="space-y-2">
              {visibleColumns.role && e.role && (
                <div className="ui-text-body flex items-center gap-2">
                  <i className="ri-briefcase-line text-muted-foreground" />
                  {e.role}
                </div>
              )}
              {visibleColumns.department && e.department && (
                <div className="ui-text-body flex items-center gap-2">
                  <i className="ri-building-line text-muted-foreground" />
                  {e.department}
                </div>
              )}
              {visibleColumns.branch && e.branches?.name && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-50 dark:border-slate-800">
                  <div className="ui-text-emphasis flex items-center gap-2 truncate">
                    <i className="ri-building-line text-muted-foreground shrink-0" />
                    <span className="truncate">{e.branches.name}</span>
                  </div>
                  {e.work_locations?.name ? (
                    <span className="ui-text-badge inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 px-2 py-0.5 rounded-lg shrink-0 whitespace-nowrap shadow-2xs">
                      <i className="ri-map-pin-2-fill text-[9px] text-emerald-500 dark:text-emerald-400" />
                      <span>{e.work_locations.name}</span>
                    </span>
                  ) : (
                    <span className="ui-text-caption shrink-0">{tx("Main Office")}</span>
                  )}
                </div>
              )}
            </div>
            {visibleColumns.account && (
              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                {hasAccount ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <i className="ri-checkbox-circle-line" />{tx("Active Account")}</span>
                ) : isInvited ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                    <i className="ri-mail-send-line" />{tx("Invited")}</span>
                ) : !hasContact && isBiometricEligible ? (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-medium text-foreground bg-muted border border-border px-2 py-0.5 rounded-md"
                    title={tx("Biometric fingerprint machine only")}
                  >
                    <i className="ri-fingerprint-line text-muted-foreground" />{tx("Biometric Only")}</span>
                ) : (
                  <span className="text-xs text-muted-foreground">{tx("No Account")}</span>
                )}
                {canManage && (
                  <div className="flex items-center gap-1.5" onClick={(ev) => ev.stopPropagation()}>
                    {!hasAccount && hasRealEmail && onInvite && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          onInvite(e);
                        }}
                        disabled={invitingId === e.email}
                        className="p-1 text-muted-foreground hover:text-primary rounded-lg transition-colors cursor-pointer"
                        title={tx(isInvited ? "Resend Invite" : "Send Account Invite")}
                      >
                        <i className={`ri-${invitingId === e.email ? "loader-4-line animate-spin" : isInvited ? "mail-send-line" : "user-add-line"} text-base`} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        onDelete(e);
                      }}
                      disabled={deletingId === e.id}
                      className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title={tx("Delete Employee")}
                    >
                      <i className={`ri-${deletingId === e.id ? "loader-4-line animate-spin" : "delete-bin-line"} text-base`} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </Link>
        );
      })}
    </div>
  );
});
