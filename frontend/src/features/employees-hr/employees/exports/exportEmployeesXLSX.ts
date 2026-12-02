import type { Employee, AccountStatus } from '../types';
import type { EmployeeDirectoryExportOptions } from '../employeeDirectoryDisplay';
import { buildEmployeeFullReportData } from './employeeFullReportData';
import { downloadEmployeeFormXlsx } from './exportEmployeeFormXlsx';
import { fetchAllMovements } from '@/features/employees-hr/status-changes/services/movementService';

export async function exportEmployeesXLSX(
  employees: Employee[],
  accountStatus: Record<string, AccountStatus> = {},
  options: EmployeeDirectoryExportOptions = {},
): Promise<boolean> {
  const [data, movements] = await Promise.all([
    buildEmployeeFullReportData(employees, accountStatus, options),
    fetchAllMovements().catch(() => []),
  ]);
  const sources = employees.map((employee, index) => ({
    ...employee,
    line_manager: employee.line_manager || String(data[index]?.['Line Manager / Reports To'] || ''),
    employee_movements: movements.filter(movement => movement.employee_id === employee.id),
  }));
  downloadEmployeeFormXlsx(sources, `employees_full_form_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}
