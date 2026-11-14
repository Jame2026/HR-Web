import { uiText as appUiText } from "@/i18n/ui-text";
import type { Employee, AccountStatus } from '../types';
import { toast } from '@/components/Toast';
import type { EmployeeDirectoryExportOptions } from '../employeeDirectoryDisplay';
import { buildEmployeeFullReportData } from './employeeFullReportData';
import { EMPLOYEE_FULL_REPORT_HEADERS } from './employeeFullReportOrder';

export async function exportEmployeesCSV(
  employees: Employee[],
  accountStatus: Record<string, AccountStatus> = {},
  options: EmployeeDirectoryExportOptions = {},
): Promise<boolean> {
  const data = await buildEmployeeFullReportData(employees, accountStatus, options);
  const quote = (value: string | number) => {
    const text = String(value);
    // Keep employee-supplied values as text in spreadsheet applications.
    const safe = text !== '-' && /^[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = '\uFEFF' + [EMPLOYEE_FULL_REPORT_HEADERS, ...data.map((row) => EMPLOYEE_FULL_REPORT_HEADERS.map((field) => row[field]))]
    .map((row) => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `employees_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  toast(appUiText("Export complete"), appUiText("{{value0}} employee(s) exported to CSV", { value0: (employees.length) }), 'success');
  return true;
}
