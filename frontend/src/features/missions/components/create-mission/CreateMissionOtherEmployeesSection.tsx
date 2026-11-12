import React from "react";
import type { FullEmployee } from "@/features/attendance-scheduling";

interface CreateMissionOtherEmployeesSectionProps {
  isWorkingOutside?: boolean;
  selectedOthers: FullEmployee[];
  onOpenAddModal: () => void;
  onRemoveEmployee: (id: string) => void;
}

export const CreateMissionOtherEmployeesSection: React.FC<CreateMissionOtherEmployeesSectionProps> = ({
  isWorkingOutside = false,
  selectedOthers,
  onOpenAddModal,
  onRemoveEmployee,
}) => {
  return (
    <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
          {isWorkingOutside ? "EMPLOYEES WORKING OUTSIDE" : "EMPLOYEE ON MISSION"}
        </h3>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-add-circle-line text-sm" />
          <span>{isWorkingOutside ? "Add Employees" : "Add Employees"}</span>
        </button>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700 select-none">
            <tr>
              <th className="py-2.5 px-4 w-12 text-center">No.</th>
              <th className="py-2.5 px-4">Employee Code</th>
              <th className="py-2.5 px-4">Employee Name</th>
              <th className="py-2.5 px-4">Department</th>
              <th className="py-2.5 px-4">Designation</th>
              <th className="py-2.5 px-4 w-12 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {selectedOthers.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-4 px-4 text-center bg-white dark:bg-slate-900 text-slate-400 select-none font-normal"
                >
                  Empty Allotment
                </td>
              </tr>
            ) : (
              selectedOthers.map((emp, idx) => {
                const name = (
                  emp.display_name?.trim() ||
                  emp.full_name?.trim() ||
                  `${emp.last_name || ""} ${emp.first_name || ""}`
                ).trim();
                return (
                  <tr
                    key={emp.id}
                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-700 dark:text-slate-200">
                      {emp.employee_code || emp.biometric_user_id || "—"}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                      {name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                      {emp.department || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                      {emp.role || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onRemoveEmployee(emp.id)}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-1"
                        title="Remove employee"
                      >
                        <i className="ri-close-line text-sm" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

