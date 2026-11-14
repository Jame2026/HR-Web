import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee } from "../../../types";
import { formatDMY } from "../../../dateUtils";

interface Props {
  employee: Employee;
}

export const ProfileBankAndIdSection = memo(function ProfileBankAndIdSection({
  employee,
}: Props) {
  const $ui = useAppUiText();
  const [showBankPrivacy, setShowBankPrivacy] = useState(false);

  const bankAccounts = employee.bank_accounts && employee.bank_accounts.length > 0
    ? employee.bank_accounts
    : employee.bank_account_number
    ? [
        {
          payment_method: employee.bank_name || "ABA Payment",
          account_number: employee.bank_account_number,
        },
      ]
    : [];

  const identifications = employee.identifications && employee.identifications.length > 0
    ? employee.identifications
    : employee.national_id_number
    ? [
        {
          identification_type: "Identity Card",
          identification_number: employee.national_id_number,
          expiration_date: "-",
        },
      ]
    : [];

  return (
    <div className="space-y-6 pt-4 border-t border-border">
      {/* 1. Employee Bank Account */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("EMPLOYEE BANK ACCOUNT")}</h3>
          <button
            type="button"
            onClick={() => setShowBankPrivacy((prev) => !prev)}
            className="border border-sky-400 text-sky-600 dark:text-sky-400 text-xs px-3 py-0.5 rounded-full font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
          >
            {showBankPrivacy ? $ui("Hide Privacy") : $ui("Show Privacy")}
          </button>
        </div>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-4">{$ui("Payment Method")}</th>
                <th className="py-2 px-4">{$ui("Bank Account Number")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {bankAccounts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Bank Accounts")}</td>
                </tr>
              ) : (
                bankAccounts.map((b, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-4">{b.payment_method || "-"}</td>
                    <td className="py-2 px-4">
                      {showBankPrivacy ? b.account_number || "-" : "*****"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Identification Info */}
      <div>
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-2.5">{$ui("IDENTIFICATION INFO")}</h3>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-4">{$ui("Identification Type")}</th>
                <th className="py-2 px-4">{$ui("Identification Number")}</th>
                <th className="py-2 px-4">{$ui("Expiration Date")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {identifications.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Identifications")}</td>
                </tr>
              ) : (
                identifications.map((idItem, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-4">{idItem.identification_type || "-"}</td>
                    <td className="py-2 px-4">{idItem.identification_number || "-"}</td>
                    <td className="py-2 px-4">{$ui(formatDMY(idItem.expiration_date))}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
