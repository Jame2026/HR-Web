import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee } from "../../../types";

interface Props {
  employee: Employee;
}

export const ProfileAddressContactSection = memo(function ProfileAddressContactSection({
  employee,
}: Props) {
  const $ui = useAppUiText();
  const [showPhone, setShowPhone] = useState(false);

  const currentAddress =
    employee.current_address ||
    (employee.same_as_present_address !== false ? employee.permanent_address : "") ||
    "-";

  return (
    <div className="space-y-6 pt-4 border-t border-border">
      {/* 1. Current Address Info */}
      <div className="space-y-3">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("CURRENT ADDRESS INFO")}</h3>

        <div className="space-y-1.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Address")}</span>
            <span className="sm:col-span-9 text-foreground">{currentAddress}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("City")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_city || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Province")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_province || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Postal Code")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_postal_code || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Country")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_country || $ui("Cambodia")}</span>
          </div>
        </div>
      </div>

      {/* 2. Permanent Address Info */}
      <div className="space-y-3">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("PERMANENT ADDRESS INFO")}</h3>

        <div className="space-y-1.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Address")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_address || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("City")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_city || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Province")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_province || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Postal Code")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_postal_code || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Country")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.permanent_country || $ui("Cambodia")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
            <span className="sm:col-span-3 text-foreground">{$ui("Same as Present Address")}</span>
            <span className="sm:col-span-9">
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded border border-slate-400 bg-muted text-[10px] text-foreground">
                {employee.same_as_present_address !== false ? "✓" : ""}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Contact Info */}
      <div className="space-y-3">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("CONTACT INFO")}</h3>

        <div className="space-y-1.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
            <span className="sm:col-span-3 text-foreground">{$ui("Phone Number")}</span>
            <span className="sm:col-span-9 text-foreground inline-flex items-center gap-1.5">
              {showPhone ? employee.phone || "-" : "*****"}
              <button
                type="button"
                onClick={() => setShowPhone((prev) => !prev)}
                className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
                title={showPhone ? $ui("Hide Phone") : $ui("Show Phone")}
              >
                <i className={showPhone ? "ri-eye-off-line" : "ri-eye-line"} />
              </button>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Home Phone Number")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.home_phone || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Office Phone Number")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.office_phone || ""}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Email")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.email || ""}</span>
          </div>
        </div>
      </div>
    </div>
  );
});
