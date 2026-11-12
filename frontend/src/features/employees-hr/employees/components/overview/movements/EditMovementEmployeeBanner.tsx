import React from "react";
import type { Employee } from "../../../types";

interface Props {
  employee: Employee;
}

export const EditMovementEmployeeBanner: React.FC<Props> = ({ employee }) => {
  const branchName =
    employee.branches?.name ||
    employee.bu_full_name ||
    (employee as any).company ||
    employee.code_bu ||
    "HQ";
  const deptName = employee.department || "General";
  const roleName = employee.role || employee.position || "Staff";
  const empCode =
    employee.employee_code ||
    (employee as any).employee_id ||
    employee.biometric_user_id ||
    "ID";

  return (
    <div>
      <h3 className="text-[11px] font-bold text-[#0284c7] uppercase tracking-wider mb-3">
        EMPLOYEE INFO
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
        <label className="md:col-span-3 text-xs font-medium text-slate-600 dark:text-slate-300 md:text-right pr-2">
          Employee <span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-9">
          <div className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded bg-slate-50/70 dark:bg-slate-800/70 flex items-center justify-between shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px] text-slate-600 dark:text-slate-300 uppercase shrink-0">
                {employee.last_name?.[0] || ""}{employee.first_name?.[0] || ""}
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                  {employee.last_name} {employee.first_name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {branchName} · {deptName} · {roleName}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-slate-400 bg-slate-200/60 dark:bg-slate-700 px-2 py-0.5 rounded">
              {empCode}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
