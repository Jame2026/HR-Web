import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee, ReportEntry } from "../../../types";
import { formatDMY } from "../../../dateUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { cleanOrgUnitName } from "../../../orgUnitUtils";
import { displaySupervisorName } from "../../overview/movements/movementDisplayUtils";

interface Props {
  employee: Employee;
  manager?: ReportEntry | null;
  /** Original joining record snapshot; applied change statuses must not rewrite what the employee joined with. */
  joiningSnapshot?: Record<string, any> | null;
}

export const JoiningMainInfoSection = memo(function JoiningMainInfoSection({
  employee,
  manager,
  joiningSnapshot,
}: Props) {
  const $ui = useAppUiText();
  const [showJoinRate, setShowJoinRate] = useState(false);
  const [showContractRate, setShowContractRate] = useState(false);
  const [showAfterRate, setShowAfterRate] = useState(false);

  // Prefer the saved joining snapshot; fall back to the employee row for records without joining history.
  const snapshot = joiningSnapshot || {};
  const pick = (...candidates: any[]) => {
    for (const value of candidates) {
      if (value !== undefined && value !== null && String(value).trim() !== "" && String(value) !== "—") return value;
    }
    return undefined;
  };
  const snap = (key: string) => snapshot[key];

  const site = pick(snap("site"), employee.site, employee.work_locations?.name, employee.branches?.name) || "-";
  const department = cleanOrgUnitName(pick(snap("department"), employee.department) as string) || "-";
  const division = cleanOrgUnitName(pick(snap("division"), employee.division) as string) || "-";
  const designation = pick(snap("position"), snap("role"), employee.position, employee.employee_level, employee.title) || "-";
  const businessUnit = pick(snap("bu_full_name"), employee.bu_full_name, employee.branches?.name, employee.code_bu) || "-";
  const employeeLevel = pick(snap("employee_level"), employee.employee_level, (employee as any).level) || "-";
  const snapshotSupervisor = pick(snap("line_manager"), snap("supervisor"));
  const supervisorName = snapshotSupervisor
    ? displaySupervisorName(String(snapshotSupervisor))
    : employee.reports_to && manager?.id === employee.reports_to && manager.id !== employee.id
      ? displaySupervisorName(formatKhmerFullName(manager))
      : displaySupervisorName(employee.line_manager);
  const headOfDepartment = pick(snap("head_of_department"), employee.head_of_department) || "-";

  const joinDate = formatDMY(employee.join_date || employee.start_date);
  const effectiveDate = formatDMY(pick(snap("contract_effective_date"), employee.contract_effective_date, employee.join_date, employee.start_date) as string);
  const endDate = (pick(snap("contract_end_date"), employee.contract_end_date) as string | undefined)
    ? formatDMY(String(pick(snap("contract_end_date"), employee.contract_end_date)))
    : "Never";

  const joinRateVal = pick(snap("basic_salary"), snap("contract_rate"), employee.basic_salary, employee.contract_rate) ?? "-";
  const contractRateVal = pick(snap("contract_rate"), snap("basic_salary"), employee.contract_rate, employee.basic_salary) ?? "-";
  const afterRateVal = pick(snap("contract_rate_after"), employee.contract_rate_after) ?? "-";
  const rateCurrency = (pick(snap("contract_rate_currency"), employee.contract_rate_currency) as string) || "-";
  const rateFrequency = (pick(snap("contract_rate_frequency"), employee.contract_rate_frequency) as string) || "-";
  const afterCurrency = (pick(snap("contract_rate_after_currency"), employee.contract_rate_after_currency) as string) || "-";
  const afterFrequency = (pick(snap("contract_rate_after_frequency"), employee.contract_rate_after_frequency) as string) || "-";
  const salaryType = (pick(snap("payroll_structure"), employee.payroll_structure) as string) || "-";
  const contractTypeValue = pick(snap("contract_type"), employee.contract_type) as string | undefined;
  const employmentTypeValue = pick(snap("employment_type"), employee.employment_type) as string | undefined;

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
              <span>{rateCurrency} {showJoinRate ? joinRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui(rateFrequency)}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui(salaryType)}</span>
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
            <span className="sm:col-span-9 text-foreground">{$ui(salaryType)}</span>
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
              {contractTypeValue || $ui("PERMANENT (UDC)")}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-1">
            <span className="sm:col-span-3 text-foreground">{$ui("Employee Type")}</span>
            <span className="sm:col-span-9 text-foreground">
              {employmentTypeValue || $ui("FULL-TIME")}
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
              <span>{rateCurrency} {showContractRate ? contractRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui(rateFrequency)}</span>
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
              <span>{afterCurrency} {showAfterRate ? afterRateVal : "*****"}</span>
              <span className="bg-[#0284c7] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs">{$ui(afterFrequency)}</span>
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
            <span className="sm:col-span-3 text-foreground">{$ui("Annual Leave Days")}</span>
            <span className="sm:col-span-9 text-foreground">
              {$ui("{{days}} days / year", { days: employee.annual_leave_days ?? 18 })}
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
