import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { FullEmployee } from "@/features/attendance-scheduling";
import { SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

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
  const $ui = useAppUiText();
  return (
    <div className={SECTION_CARD}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className={SECTION_TITLE}>
          {isWorkingOutside ? $ui("EMPLOYEES WORKING OUTSIDE") : $ui("EMPLOYEE ON MISSION")}
        </h3>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-add-circle-line text-sm" />
          <span>{$ui("Add Employees")}</span>
        </button>
      </div>

      <div className="border border-border rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted text-foreground font-semibold border-b border-border select-none">
            <tr>
              <th className="py-2.5 px-4 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2.5 px-4">{$ui("Employee Code")}</th>
              <th className="py-2.5 px-4">{$ui("Employee Name")}</th>
              <th className="py-2.5 px-4">{$ui("Division")}</th>
              <th className="py-2.5 px-4">{$ui("Department")}</th>
              <th className="py-2.5 px-4">{$ui("Position")}</th>
              <th className="py-2.5 px-4 w-12 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {selectedOthers.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-4 px-4 text-center bg-white text-muted-foreground select-none font-normal"
                >{$ui("Empty Allotment")}</td>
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
                    className="border-b border-border hover:bg-accent transition-colors"
                  >
                    <td className="py-2.5 px-4 text-center text-muted-foreground font-semibold">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-mono font-medium text-foreground">
                      {emp.employee_code || emp.biometric_user_id || "—"}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-foreground">
                      {name}
                    </td>
                    <td className="py-2.5 px-4 text-foreground">
                      {emp.division || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-foreground">
                      {emp.department || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-foreground">
                      {emp.role || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onRemoveEmployee(emp.id)}
                        className="text-muted-foreground hover:text-rose-500 cursor-pointer transition-colors p-1"
                        title={$ui("Remove employee")}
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

