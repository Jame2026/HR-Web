import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState } from "react";
import type { Employee, ReportEntry } from "../../../types";
import { formatDMY } from "../../../dateUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { cleanOrgUnitName } from "../../../orgUnitUtils";
import { fetchMovementsByEmployeeId } from "@/features/employees-hr/status-changes/services/movementService";

interface Props {
  employee: Employee;
  manager?: ReportEntry | null;
}

export const JoiningMainInfoSection = memo(function JoiningMainInfoSection({
  employee,
  manager,
}: Props) {
  const $ui = useAppUiText();
  const [showJoinRate, setShowJoinRate] = useState(false);
  const [showContractRate, setShowContractRate] = useState(false);
  const [showAfterRate, setShowAfterRate] = useState(false);
  const [movementSalary, setMovementSalary] = useState<string | number | null>(null);
  const [movementSalaryAfter, setMovementSalaryAfter] = useState<string | number | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadMovementInfo = async () => {
      try {
        const movements = await fetchMovementsByEmployeeId(employee.id);
        const latestSalary = [...movements]
          .sort((a, b) => new Date(b.effective_date || b.created_at).getTime() - new Date(a.effective_date || a.created_at).getTime())
          .map((movement) => movement.new_values?.new_salary ?? movement.new_values?.salary ?? movement.new_values?.basic_salary)
          .find((salary) => salary !== undefined && salary !== null && String(salary).trim() !== "");
        const latestSalaryAfter = [...movements]
          .sort((a, b) => new Date(b.effective_date || b.created_at).getTime() - new Date(a.effective_date || a.created_at).getTime())
          .map((movement) => movement.new_values?.salary_after_contract ?? movement.new_values?.salary_after)
          .find((salary) => salary !== undefined && salary !== null && String(salary).trim() !== "");

        if (isActive) {
          setMovementSalary(latestSalary ?? null);
          setMovementSalaryAfter(latestSalaryAfter ?? null);
        }
      } catch (error) {
        console.warn("Could not load movement info:", error);
        if (isActive) {
          setMovementSalary(null);
          setMovementSalaryAfter(null);
        }
      }
    };

    void loadMovementInfo();
    window.addEventListener("employee-movement-created", loadMovementInfo);
    return () => {
      isActive = false;
      window.removeEventListener("employee-movement-created", loadMovementInfo);
    };
  }, [employee.id]);

  const site = employee.site || employee.work_locations?.name || employee.branches?.name || "-";
  const department = cleanOrgUnitName(employee.department) || "-";
  const division = cleanOrgUnitName(employee.division) || "-";
  const designation = employee.position || employee.employee_level || employee.title || "-";
  const businessUnit = employee.bu_full_name || employee.branches?.name || employee.code_bu || "-";
  const employeeLevel = employee.employee_level || (employee as any).level || "-";
  const supervisorName = employee.reports_to && manager?.id === employee.reports_to && manager.id !== employee.id
    ? formatKhmerFullName(manager)
    : "-";
  const headOfDepartment = employee.head_of_department || "-";

  const joinDate = formatDMY(employee.join_date || employee.start_date);
  const effectiveDate = formatDMY(employee.contract_effective_date || employee.join_date || employee.start_date);
  const endDate = employee.contract_end_date ? formatDMY(employee.contract_end_date) : "Never";

const joinRateVal =
    movementSalary != null
      ? String(movementSalary)
      : employee.basic_salary != null && String(employee.basic_salary).trim() !== ""
        ? String(employee.basic_salary)
        : employee.contract_rate != null && String(employee.contract_rate).trim() !== ""
          ? String(employee.contract_rate)
          : "0";

  const contractRateVal =
    movementSalary != null
      ? String(movementSalary)
      : employee.contract_rate != null && String(employee.contract_rate).trim() !== ""
        ? String(employee.contract_rate)
        : employee.basic_salary != null && String(employee.basic_salary).trim() !== ""
          ? String(employee.basic_salary)
          : "0";

  const afterRateVal =
    movementSalaryAfter != null
      ? String(movementSalaryAfter)
      : employee.contract_rate_after != null && String(employee.contract_rate_after).trim() !== ""
        ? String(employee.contract_rate_after)
        : "0";

  return (
    <div className="space-y-6">
      {/* 1. Joining Info */}
      <div className="space-y-3">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("JOINING INFO")}</h3>

        <div className="space-y-1.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Joining Date")}</span>
            <span className="sm:col-span-9 text-foreground">{joinDate}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Division")}</span>
            <span className="sm:col-span-9 text-foreground">{division}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Department")}</span>
            <span className="sm:col-span-9 text-foreground">{department}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Site")}</span>
            <span className="sm:col-span-9 text-foreground">{site}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Position")}</span>
            <span className="sm:col-span-9 text-foreground">{designation}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
            <span className="sm:col-span-3 text-foreground">{$ui("Salary")}</span>
            <span className="sm:col-span-9 text-foreground inline-flex items-center gap-1.5 flex-wrap">
              <span>USD {showJoinRate ? joinRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui("Monthly")}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui("Gross")}</span>
              <button
                type="button"
                onClick={() => setShowJoinRate((p) => !p)}
                className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
                title={showJoinRate ? $ui("Hide Salary") : $ui("Show Salary")}
              >
                <i className={showJoinRate ? "ri-eye-off-line" : "ri-eye-line"} />
              </button>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Supervisor")}</span>
            <span className="sm:col-span-9 text-foreground">{supervisorName}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Head of Department")}</span>
            <span className="sm:col-span-9 text-foreground">{headOfDepartment}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Approval Condition")}</span>
            <span className="sm:col-span-9 text-foreground">{employee.leave_approval_condition || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Working Shift")}</span>
            <span className="sm:col-span-9 text-foreground">{(employee as any).working_shift_name || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Business Unit")}</span>
            <span className="sm:col-span-9 text-foreground">{businessUnit}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Salary Type")}</span>
            <span className="sm:col-span-9 text-foreground">{(employee as any).payroll_structure || "-"}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Employee Level")}</span>
            <span className="sm:col-span-9 text-foreground">{employeeLevel}</span>
          </div>
        </div>
      </div>

      {/* 2. Contract Info */}
      <div className="space-y-3 pt-4 border-t border-border">
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("CONTRACT INFO")}</h3>

        <div className="space-y-1.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Contract Type")}</span>
            <span className="sm:col-span-9 text-foreground">
              {employee.contract_type || $ui("PERMANENT (UDC)")}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Employee Type")}</span>
            <span className="sm:col-span-9 text-foreground">
              {employee.employment_type || $ui("FULL-TIME")}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Effective Date")}</span>
            <span className="sm:col-span-9 text-foreground">{effectiveDate}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("End Date")}</span>
            <span className="sm:col-span-9 text-foreground">{endDate}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
            <span className="sm:col-span-3 text-foreground">{$ui("Salary")}</span>
            <span className="sm:col-span-9 text-foreground inline-flex items-center gap-1.5 flex-wrap">
              <span>USD {showContractRate ? contractRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui("Monthly")}</span>
              <button
                type="button"
                onClick={() => setShowContractRate((p) => !p)}
                className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
                title={showContractRate ? $ui("Hide Salary") : $ui("Show Salary")}
              >
                <i className={showContractRate ? "ri-eye-off-line" : "ri-eye-line"} />
              </button>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1 items-center">
            <span className="sm:col-span-3 text-foreground">{$ui("Salary After Probation")}</span>
            <span className="sm:col-span-9 text-foreground inline-flex items-center gap-1.5 flex-wrap">
              <span>USD {showAfterRate ? afterRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui("Monthly")}</span>
              <button
                type="button"
                onClick={() => setShowAfterRate((p) => !p)}
                className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
                title={showAfterRate ? $ui("Hide Salary") : $ui("Show Salary")}
              >
                <i className={showAfterRate ? "ri-eye-off-line" : "ri-eye-line"} />
              </button>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Remark")}</span>
            <span className="sm:col-span-9 text-foreground">
              {employee.contract_remark || "-"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
