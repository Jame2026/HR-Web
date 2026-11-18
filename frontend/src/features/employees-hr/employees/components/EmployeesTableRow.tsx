import { useUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { memo } from "react";
import type { Employee } from "../types";
import { getJobStatusBadge } from "../constants";
import { EmployeeInfoCell, DepartmentLocationCell } from "./table/EmployeeRowCells";
import { EmployeeActionDropdown } from "./table/EmployeeActionDropdown";
import { employeeDirectoryDisplay } from "../employeeDirectoryDisplay";

interface EmployeesTableRowProps {
  employee: Employee;
  index: number;
  canManage: boolean;
  showSalary?: boolean;
  onInvite?: (e: Employee) => void;
  onSetUpPhoneAccount?: (e: Employee) => void;
  onDelete: (e: Employee) => void;
  onEdit?: (e: Employee) => void;
  onChangeStatus?: (e: Employee) => void;
  onDisable?: (e: Employee) => void;
  onDeactivate?: (e: Employee) => void;
}

export const EmployeesTableRow = memo(function EmployeesTableRow({
  employee: e,
  index,
  canManage,
  showSalary = false,
  onSetUpPhoneAccount,
  onDelete,
  onEdit,
  onChangeStatus,
  onDisable,
  onDeactivate,
}: EmployeesTableRowProps) {
  const tx = useUiText();
  const { t } = useTranslation();
  const row = employeeDirectoryDisplay(e, showSalary);
  const { code: employeeCode, name: fullName, position: designation, employmentType: empType,
    department, site: siteName, contractType, contractPeriod } = row;
  const statusBadge = getJobStatusBadge(e.status);

  return (
    <tr
      className="hover:bg-muted/50 transition-colors text-[13px] text-foreground"
    >
      <td className="border-b border-border/70 py-4 px-2 text-center text-muted-foreground font-medium">
        {index + 1}
      </td>

      {/* Employee Identity Cell with Globe BU Badge */}
      <EmployeeInfoCell
        employee={e}
        fullName={fullName}
        employeeCode={employeeCode}
      />

      {/* Designation */}
      <td className="border-b border-border/70 py-4 px-3">
        <p className="font-medium text-foreground truncate">{designation}</p>
        <span className="inline-block mt-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-white">
          {tx(empType)}
        </span>
      </td>

      {/* Division */}
      <td className="border-b border-border/70 py-4 px-3">
        <p className="font-medium text-foreground truncate text-xs">
          {row.division}
        </p>
      </td>

      {/* Department with Building Site Badge */}
      <DepartmentLocationCell department={department} siteName={siteName} />

      {/* Joining Date */}
      <td className="border-b border-border/70 py-4 px-3 text-foreground whitespace-nowrap">
        {row.joiningDate}
      </td>

      {/* Contract */}
      <td className="border-b border-border/70 py-4 px-3">
        <p className="font-medium text-foreground truncate">{tx(contractType)}</p>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap block">{contractPeriod.startsWith('End: ') ? tx('End: {{date}}', { date: contractPeriod.slice(5) }) : tx(contractPeriod)}</span>
      </td>

      {/* Salary */}
      <td className="border-b border-border/70 py-4 px-3">
        <p className="font-mono text-foreground font-semibold text-xs">
          {row.rate}
        </p>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
            {tx(row.salaryFrequency)}
          </span>
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
            {tx(row.taxMethod)}
          </span>
        </div>
      </td>

      {/* Status */}
      <td className="border-b border-border/70 py-4 px-3">
        <div className="flex flex-col gap-0.5 items-start">
          {e.current_change_status && (
            <span className="inline-block max-w-40 truncate rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium leading-tight text-sky-700 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300" title={e.current_change_status}>
              {tx(e.current_change_status)}
            </span>
          )}
          <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full border border-border whitespace-nowrap leading-tight ${statusBadge.jobStatus === "Black List" ? "bg-destructive/10 text-destructive" : statusBadge.jobStatus === "Exited" ? "bg-muted text-muted-foreground" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"}`}>
            {tx(statusBadge.jobStatus)}
          </span>
          <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full border border-border whitespace-nowrap leading-tight bg-muted text-muted-foreground`}>
            {t(`employees.status.${e.status}`, { defaultValue: statusBadge.lifecycleStatus })}
          </span>
        </div>
      </td>

      {/* Action Dropdown */}
      <td className="border-b border-border/70 py-4 px-3 text-center">
        <EmployeeActionDropdown
          employee={e}
          canManage={canManage}
          onEdit={onEdit}
          onChangeStatus={onChangeStatus}
          onSetUpPhoneAccount={onSetUpPhoneAccount}
          onDelete={onDelete}
          onDisable={onDisable}
          onDeactivate={onDeactivate}
        />
      </td>
    </tr>
  );
});
