import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { Employee } from "../../types";
import { formatEmployeePosition, formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDMY } from "../../utils/missionDateUtils";

interface ViewMissionEmployeeInfoProps {
  employee: Employee | null | undefined;
  supervisorName?: string;
}

function contractTypeLabel(contractType?: string | null): string {
  if (!contractType || contractType === "PERMANENT" || contractType.toUpperCase().includes("UDC")) {
    return "PERMANENT (UDC)";
  }
  return contractType;
}

function employmentStatusLabel(status?: string | null): string {
  if (!status || status.toLowerCase() === "active") return "Employed";
  return status;
}

export const ViewMissionEmployeeInfo: React.FC<ViewMissionEmployeeInfoProps> = ({
  employee,
  supervisorName,
}) => {
  const $ui = useAppUiText();
  const [showRate, setShowRate] = useState(false);
  const emp = employee as any;

  const fullName = emp ? formatKhmerFullName(emp) : "—";
  const employeeCode = emp?.employee_code || emp?.biometric_user_id || "—";
  const designation = formatEmployeePosition((emp as any)?.position || emp?.role, (emp as any)?.employee_level) || "—";
  const department = emp?.department || "—";

  const resolvedSupervisor =
    supervisorName ||
    emp?.line_manager ||
    (emp?.employees
      ? formatKhmerFullName(emp.employees)
      : "—");

  const employeeType = emp?.employment_type ? emp.employment_type.toUpperCase() : "FULL-TIME";
  const contractType = contractTypeLabel(emp?.contract_type);

  const site = emp?.site || emp?.branches?.name || "CKHQ";

  const currency = emp?.contract_rate_currency || "USD";
  const frequency = emp?.contract_rate_frequency || "Monthly";
  const rateVal = emp?.contract_rate != null ? Number(emp.contract_rate).toLocaleString(getUiLocale("en-US"), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";
  const maskedRate = `${currency} ${showRate ? rateVal : "*****"}`;

  const joiningDate = formatDMY(emp?.join_date) || "13/10/2025";
  const statusLabel = employmentStatusLabel(emp?.status);

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h2>
      <div className="border border-border rounded-sm p-6 sm:p-7 bg-white shadow-2xs">
        <div className="flex flex-col md:flex-row items-start gap-8 sm:gap-12">
          {/* Avatar & Employed Badge */}
          <div className="flex flex-col items-center shrink-0 w-36 sm:w-44">
            <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center">
              {emp?.avatar_url ? (
                <img
                  src={emp.avatar_url}
                  alt={fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-muted-foreground">
                  {fullName !== "—" ? fullName.slice(0, 2).toUpperCase() : $ui("EM")}
                </span>
              )}
            </div>
            <div className="mt-3 px-3 py-0.5 bg-[#e6f9f0] dark:bg-emerald-950/40 text-[#10b981] dark:text-emerald-400 text-[11px] font-semibold rounded-xs shadow-2xs">
              {$ui(statusLabel)}
            </div>
          </div>

          {/* 3 Columns */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 w-full text-xs">
            {/* Column 1 */}
            <div className="space-y-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-foreground leading-tight">
                  {fullName}
                </h3>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {employeeCode}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Employee Code")}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {designation}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Position")}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs uppercase leading-relaxed">
                  {department}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Department")}</p>
              </div>
            </div>

            {/* Column 2 */}
            <div className="space-y-4 md:pt-7">
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {resolvedSupervisor}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Supervisor")}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs uppercase">
                  {employeeType}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Employee Type")}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {contractType}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Contract Type")}</p>
              </div>
            </div>

            {/* Column 3 */}
            <div className="space-y-4 md:pt-7">
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {site}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Site")}</p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-foreground text-xs">
                    {maskedRate}
                  </span>
                  <span className="bg-[#0284c7] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-xs">
                    {frequency}
                  </span>
                  <span className="bg-[#0284c7] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-xs">{$ui("Gross")}</span>
                  <button
                    type="button"
                    onClick={() => setShowRate(!showRate)}
                    className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer ml-0.5 transition-colors"
                    title={showRate ? $ui("Hide rate") : $ui("Show rate")}
                  >
                    <i className={showRate ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Rate")}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground text-xs">
                  {joiningDate}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-normal">{$ui("Joining Date")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

