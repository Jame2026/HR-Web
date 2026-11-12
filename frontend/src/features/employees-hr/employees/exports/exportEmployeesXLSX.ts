import type { Employee, AccountStatus } from '../types';
import type { EmployeeDirectoryExportOptions } from '../employeeDirectoryDisplay';
import { buildEmployeeFullReportData } from './employeeFullReportData';
import { EMPLOYEE_FULL_REPORT_HEADERS } from './employeeFullReportOrder';

export async function exportEmployeesXLSX(
  employees: Employee[],
  accountStatus: Record<string, AccountStatus> = {},
  options: EmployeeDirectoryExportOptions = {},
): Promise<boolean> {
  const data = await buildEmployeeFullReportData(employees, accountStatus, options);
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet([EMPLOYEE_FULL_REPORT_HEADERS, ...data.map((row) => EMPLOYEE_FULL_REPORT_HEADERS.map((field) => row[field]))]);
  sheet['!cols'] = EMPLOYEE_FULL_REPORT_HEADERS.map((field) => ({ wch: field === 'No.' ? 6 : /Address|Email/.test(field) ? 30 : 22 }));
  sheet['!wrapText'] = true;
  sheet['!freezeRows'] = 1;
  sheet['!autoFilter'] = true;
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Employee Form Data');
  XLSX.writeFile(workbook, `employees_full_form_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}
