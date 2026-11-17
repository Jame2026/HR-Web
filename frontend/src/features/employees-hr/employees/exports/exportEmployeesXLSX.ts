import type { Employee, AccountStatus } from '../types';
import type { EmployeeDirectoryExportOptions } from '../employeeDirectoryDisplay';
import { buildEmployeeFullReportData } from './employeeFullReportData';
import { downloadEmployeeFormXlsx } from './exportEmployeeFormXlsx';

export async function exportEmployeesXLSX(
  employees: Employee[],
  accountStatus: Record<string, AccountStatus> = {},
  options: EmployeeDirectoryExportOptions = {},
): Promise<boolean> {
  const data = await buildEmployeeFullReportData(employees, accountStatus, options);
  const sources = employees.map((employee, index) => ({
    ...employee,
    line_manager: employee.line_manager || String(data[index]?.['Line Manager / Reports To'] || ''),
  }));
  downloadEmployeeFormXlsx(sources, `employees_full_form_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}
