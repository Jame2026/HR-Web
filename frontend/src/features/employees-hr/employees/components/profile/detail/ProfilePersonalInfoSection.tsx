import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee } from "../../../types";
import { formatDMY } from "../../../dateUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface Props {
  employee: Employee;
}

export const ProfilePersonalInfoSection = memo(function ProfilePersonalInfoSection({
  employee,
}: Props) {
  const $ui = useAppUiText();
  const [showDob, setShowDob] = useState(false);

  const displayAs = formatKhmerFullName(employee);

  // An employee code is an HR identifier, not a biometric enrollment. Falling
  // back to it here made non-enrolled employees look enrolled.
  const enrolledId = employee.biometric_user_id || "-";
  const paymentMethod = employee.bank_accounts?.[0]?.payment_method || "-";

  return (
    <div className="space-y-3">
      <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("PERSONAL INFO")}</h3>

      <div className="space-y-1.5 text-[13px]">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Title")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.title || $ui("Mr")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("First Name")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.first_name || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Last Name")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.last_name || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Display Name as")}</span>
          <span className="sm:col-span-9 text-foreground">{displayAs}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Khmer Name (KH Name)")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.kh_name || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Employee Code")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.employee_code || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Enrolled ID")}</span>
          <span className="sm:col-span-9 text-foreground">{enrolledId}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
          <span className="sm:col-span-3 text-foreground">{$ui("Date of Birth")}</span>
          <span className="sm:col-span-9 text-foreground inline-flex items-center gap-1.5">
            {showDob ? formatDMY(employee.date_of_birth) : "*****"}
            <button
              type="button"
              onClick={() => setShowDob((prev) => !prev)}
              className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
              title={showDob ? $ui("Hide Date of Birth") : $ui("Show Date of Birth")}
            >
              <i className={showDob ? "ri-eye-off-line" : "ri-eye-line"} />
            </button>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Gender")}</span>
          <span className="sm:col-span-9 text-foreground capitalize">{employee.gender || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Marital Status")}</span>
          <span className="sm:col-span-9 text-foreground capitalize">{employee.marital_status || "-"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Nationality")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.nationality || $ui("Khmer")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
          <span className="sm:col-span-3 text-foreground">{$ui("Resident")}</span>
          <span className="sm:col-span-9">
            <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded border border-slate-400 bg-muted text-[10px] text-foreground">
              {employee.is_resident !== false ? "✓" : ""}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Fringe Benefit")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.fringe_benefit ? $ui("Yes") : $ui("No")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Blood Group")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.blood_group || ""}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Religion")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.religion || ""}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Employee Tax Number")}</span>
          <span className="sm:col-span-9 text-foreground">{employee.employee_tax_number || ""}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
          <span className="sm:col-span-3 text-foreground">{$ui("Payment Method")}</span>
          <span className="sm:col-span-9 text-foreground">{paymentMethod}</span>
        </div>
      </div>
    </div>
  );
});
