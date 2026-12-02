import type { Employee } from './types';
import { formatKhmerFullName } from '@/shared/lib/employeeName';
import { getJobStatusBadge } from './constants';

export interface EmployeeDirectoryExportOptions { showSalary?: boolean }

function displayDate(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

/** Display values for the employee directory table. */
export function employeeDirectoryDisplay(employee: Employee, showSalary = false) {
  const status = getJobStatusBadge(employee.status);
  return {
    name: formatKhmerFullName(employee),
    code: employee.employee_code || employee.id.slice(0, 8),
    position: (() => {
      const position = employee.position || employee.role || 'Staff';
      const level = employee.employee_level?.trim();
      return level && !position.toLowerCase().endsWith(`(${level.toLowerCase()})`)
        ? `${position} (${level})`
        : position;
    })(),
    employmentType: employee.employment_type || 'Full Time',
    division: employee.division || '-',
    department: employee.department || '-',
    site: employee.work_locations?.name || employee.site || '',
    joiningDate: displayDate(employee.join_date || employee.start_date),
    contractType: employee.contract_type || 'FDC',
    contractPeriod: employee.contract_end_date ? `End: ${displayDate(employee.contract_end_date)}` : 'Ongoing',
    rate: showSalary ? `${employee.basic_salary ?? employee.contract_rate ?? 0} USD` : '*****',
    salaryFrequency: employee.tax_salary_frequency || 'Monthly',
    taxMethod: employee.payroll_structure === 'Standard Monthly' ? 'Gross' : (employee.payroll_structure || 'Gross'),
    jobStatus: status.jobStatus,
    lifecycleStatus: status.lifecycleStatus,
  };
}

