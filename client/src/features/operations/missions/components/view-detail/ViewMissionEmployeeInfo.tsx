import React, { useState } from "react";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { formatDMY } from "../../utils/missionDateUtils";

interface ViewMissionEmployeeInfoProps {
  employee: Employee | null | undefined;
  supervisorName?: string;
}

export const ViewMissionEmployeeInfo: React.FC<ViewMissionEmployeeInfoProps> = ({
  employee,
  supervisorName,
}) => {
  const [showRate, setShowRate] = useState(false);
  const emp = employee as any;

  const fullName = emp ? formatKhmerFullName(emp) : "—";
  const employeeCode = emp?.employee_code || emp?.biometric_user_id || "—";
  const designation = emp?.position || emp?.role || "—";
  const department = emp?.department || "—";

  const resolvedSupervisor =
    supervisorName ||
    emp?.line_manager ||
    (emp?.employees
      ? formatKhmerFullName(emp.employees)
      : "—");

  const employeeType = emp?.employment_type ? emp.employment_type.toUpperCase() : "FULL-TIME";
  const contractType = emp?.contract_type
    ? emp.contract_type.toUpperCase().includes("UDC") || emp.contract_type === "PERMANENT"
      ? "PERMANENT (UDC)"
      : emp.contract_type
    : "PERMANENT (UDC)";

  const site = emp?.site || emp?.branches?.name || "CKHQ";

  const currency = emp?.contract_rate_currency || "USD";
  const frequency = emp?.contract_rate_frequency || "Monthly";
  const rateVal = emp?.contract_rate != null ? Number(emp.contract_rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "1,200.00";
  const maskedRate = `${currency} ${showRate ? rateVal : "*****"}`;

  const joiningDate = formatDMY(emp?.join_date) || "13/10/2025";
  const statusLabel = emp?.status ? (emp.status.toLowerCase() === "active" ? "Employed" : emp.status) : "Employed";

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        EMPLOYEE INFO
      </h2>
      <div className="border border-slate-200/90 dark:border-slate-800 rounded-sm p-6 sm:p-7 bg-white dark:bg-slate-900 shadow-2xs">
        <div className="flex flex-col md:flex-row items-start gap-8 sm:gap-12">
          {/* Avatar & Employed Badge */}
          <div className="flex flex-col items-center shrink-0 w-28 sm:w-32">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              {emp?.avatar_url ? (
                <img
                  src={emp.avatar_url}
                  alt={fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xl font-bold text-slate-500">
                  {fullName !== "—" ? fullName.slice(0, 2).toUpperCase() : "EM"}
                </span>
              )}
            </div>
            <div className="mt-3 px-3 py-0.5 bg-[#e6f9f0] dark:bg-emerald-950/40 text-[#10b981] dark:text-emerald-400 text-[11px] font-semibold rounded-xs shadow-2xs">
              {statusLabel}
            </div>
          </div>

          {/* 3 Columns */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 w-full text-xs">
            {/* Column 1 */}
            <div className="space-y-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  {fullName}
                </h3>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {employeeCode}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Employee Code
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {designation}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Designation
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs uppercase leading-relaxed">
                  {department}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Department
                </p>
              </div>
            </div>

            {/* Column 2 */}
            <div className="space-y-4 md:pt-7">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {resolvedSupervisor}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Supervisor
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs uppercase">
                  {employeeType}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Employee Type
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {contractType}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Contract Type
                </p>
              </div>
            </div>

            {/* Column 3 */}
            <div className="space-y-4 md:pt-7">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {site}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Site
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                    {maskedRate}
                  </span>
                  <span className="bg-[#0284c7] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-xs">
                    {frequency}
                  </span>
                  <span className="bg-[#0284c7] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-xs">
                    Gross
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRate(!showRate)}
                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer ml-0.5 transition-colors"
                    title={showRate ? "Hide rate" : "Show rate"}
                  >
                    <i className={showRate ? "ri-eye-off-line text-sm" : "ri-eye-line text-sm"} />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Rate
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {joiningDate}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-normal">
                  Joining Date
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

