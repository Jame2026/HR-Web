import { memo } from "react";
import type { Employee } from "../types";
import { getJobStatusBadge } from "../constants";
import { EmployeeInfoCell, DepartmentLocationCell } from "./table/EmployeeRowCells";
import { EmployeeActionDropdown } from "./table/EmployeeActionDropdown";
import { employeeDirectoryDisplay } from "../employeeDirectoryDisplay";

interface EmployeesTableRowProps {
  employee: Employee;
  index: number;
  isSelected: boolean;
  canManage: boolean;
  showSalary?: boolean;
  onSelectOne: (id: string) => void;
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
  isSelected,
  canManage,
  showSalary = false,
  onSelectOne,
  onSetUpPhoneAccount,
  onDelete,
  onEdit,
  onChangeStatus,
  onDisable,
  onDeactivate,
}: EmployeesTableRowProps) {
  const row = employeeDirectoryDisplay(e, showSalary);
  const { code: employeeCode, name: fullName, position: designation, employmentType: empType,
    department, site: siteName, contractType, contractPeriod } = row;
  const statusBadge = getJobStatusBadge(e.status);

  return (
    <tr
      className={`hover:bg-[#253C7D]/3 dark:hover:bg-[#253C7D]/10 transition-colors border-b border-slate-100 dark:border-slate-700/50 text-xs text-slate-800 dark:text-slate-200 ${
        isSelected ? "bg-[#253C7D]/5 dark:bg-[#253C7D]/15" : ""
      }`}
    >
      <td className="py-2.5 px-3 text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onSelectOne(e.id)}
          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
        />
      </td>

      <td className="py-2.5 px-2 text-center text-slate-400 dark:text-slate-500 font-medium">
        {index + 1}
      </td>

      {/* Employee Identity Cell with Globe BU Badge */}
      <EmployeeInfoCell
        employee={e}
        fullName={fullName}
        employeeCode={employeeCode}
      />

      {/* Designation */}
      <td className="py-2.5 px-3">
        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{designation}</p>
        <span className="inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800">
          {empType}
        </span>
      </td>

      {/* Division */}
      <td className="py-2.5 px-3">
        <p className="font-medium text-slate-800 dark:text-slate-200 truncate text-[11px]">
          {row.division}
        </p>
      </td>

      {/* Department with Building Site Badge */}
      <DepartmentLocationCell department={department} siteName={siteName} />

      {/* Joining Date */}
      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
        {row.joiningDate}
      </td>

      {/* Contract */}
      <td className="py-2.5 px-3">
        <p className="font-medium text-slate-700 dark:text-slate-200 truncate">{contractType}</p>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap block">{contractPeriod}</span>
      </td>

      {/* Salary */}
      <td className="py-2.5 px-3">
        <p className="font-mono text-slate-700 dark:text-slate-200 font-semibold text-xs">
          {row.rate}
        </p>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] bg-[#5b9bd5] dark:bg-blue-600 text-white leading-tight whitespace-nowrap">
            {row.salaryFrequency}
          </span>
          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] bg-[#5b9bd5] dark:bg-blue-600 text-white leading-tight whitespace-nowrap">
            {row.taxMethod}
          </span>
        </div>
      </td>

      {/* Status */}
      <td className="py-2.5 px-3">
        <div className="flex flex-col gap-0.5 items-start">
          <span className={`inline-block text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] text-white whitespace-nowrap leading-tight ${statusBadge.jobColor}`}>
            {statusBadge.jobStatus}
          </span>
          <span className={`inline-block text-[10px] font-normal px-1.5 py-0.5 rounded-[2px] text-white whitespace-nowrap leading-tight ${statusBadge.lifecycleColor}`}>
            {statusBadge.lifecycleStatus}
          </span>
        </div>
      </td>

      {/* Action Dropdown */}
      <td className="py-2.5 px-3 text-center">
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
